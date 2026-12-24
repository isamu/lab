import { groupsOf } from "./number-currency.ts";
import { isItemName, isLabelled } from "./number-label.ts";
import { wordsPattern } from "./number-pattern.ts";
import type { NumberInput, NumberReading } from "./number-reading.ts";
import { MARKS } from "./range-ends.ts";
import { isCalendarUnit } from "./shared-lead.ts";
import { spelledOpening } from "./spelled-opening.ts";

const INDENT = 16;

/** What stands between the number and the text before it: a line that is wrapped, or the end of an entry in a table cell. */
type Gap = "none" | "wrap" | "break";
const gapBefore = (input: NumberInput, start: number): Gap => {
  const { text, sourceOf } = input.reading;
  const marks = input.words.approximateMarks.map((entry) => entry.pattern);
  const before = Array.from(text.slice(Math.max(0, start - INDENT), start)).toReversed();
  // 参加者は、十二、三人: the mark behind は is one of the sentence.
  const width = before.findIndex((character) => !/\s/u.test(character) && !marks.includes(character));
  const last = before[width] ?? "";
  const between = input.source.slice(sourceOf(start - 1 - width), sourceOf(start));
  if (!/^\p{L}$/u.test(last) || (width > 0 && input.structure?.number?.(last) !== undefined) || /<br/iu.test(between)) return "break";
  return between.includes("\n") ? "wrap" : "none";
};

/** The numbers in words that open a line with a mark behind them (一、 二、): the items of a list. */
const itemNumbers = (text: string, marks: string, number: (text: string) => number | undefined): ReadonlySet<number> =>
  marks === ""
    ? new Set()
    : new Set([...text.matchAll(new RegExp(`(?:^|[\\n|])[ \\t]*(\\p{Lo}{1,3})(?:${marks})`, "gu"))].flatMap((match) => number(match[1] ?? "") ?? []));

/** An opening in words, and the closing where it says less than it means: the 三 of 十二、三人 is thirteen. */
type SpelledPair = { readonly opening: NumberReading; readonly closing: readonly [number, NumberReading] | undefined };

/** The openings in words of ranges whose end the structure reader took: the 二 of 二〜三分. */
export const spelledOpenings = (input: NumberInput): SpelledPair[] => {
  const { text, at, sourceOf } = input.reading;
  const number = input.structure?.number;
  if (number === undefined) return [];
  const { joiners, approximateMarks: marks, currencies } = input.words;
  const rangeMarks = wordsPattern([...MARKS, ...joiners.map((entry) => entry.pattern)]);
  const approximateMarks = wordsPattern(marks.map((entry) => entry.pattern));
  const items = itemNumbers(text, approximateMarks, number);
  const groups = groupsOf(currencies);
  const isItem = (start: number, itemValue: number): boolean =>
    /(?:^|[\n|])[ \t]*$/u.test(text.slice(Math.max(0, start - INDENT), start)) && (itemValue === 1 || items.has(itemValue - 1));
  /** 参加者は十二、三人: the sentence goes on into the number. In any other place 十二、 may be item 十二. */
  const goesOn = (start: number, value: number): boolean => {
    const gap = gapBefore(input, start);
    return gap === "none" || (gap === "wrap" && !items.has(value - 1));
  };
  const startsWord = (start: number): boolean => input.wordEnds.has(sourceOf(start)) && !input.isTaken(sourceOf(start));
  const isUntagged = (start: number): boolean => !input.isTagged(sourceOf(start)) && !input.isTaken(sourceOf(start));
  return [...input.quantities].flatMap(([start, { value, unit }]): SpelledPair[] => {
    const found = spelledOpening({
      text,
      closing: { start: at(start), value },
      number,
      rangeMarks,
      approximateMarks,
      startsWord,
      isUntagged,
      isLabelled: (at) => isLabelled(input, at),
      isItemName: (at) => isItemName(input, at),
      isItem,
      goesOn,
      hasPositionUnit: isCalendarUnit(input.words.positionUnits, unit),
    });
    if (found === undefined) return [];
    const own = String(found.value);
    const shared = { unit, isPutTogether: true, currency: groups.get(unit) };
    const opening = { ...shared, value: own, bareValue: own, start: sourceOf(found.start), end: sourceOf(found.end - 1) + 1 };
    const whole = found.closing === undefined ? undefined : String(found.closing);
    return [{ opening, closing: whole === undefined ? undefined : [start, { ...shared, value: whole, bareValue: whole, start, end: start }] }];
  });
};
