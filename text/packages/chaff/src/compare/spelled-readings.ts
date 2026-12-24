import { LOOK_TAG } from "./fact-text.ts";
import { groupsOf } from "./number-currency.ts";
import { isLabelled } from "./number-label.ts";
import { wordsPattern } from "./number-pattern.ts";
import type { NumberInput, NumberReading } from "./number-reading.ts";
import { MARKS } from "./range-ends.ts";
import { isCalendarUnit } from "./shared-lead.ts";
import { spelledOpening } from "./spelled-opening.ts";

const INDENT = 16;
const REACH_LINE = 64;

/** 十二、 at the start of a line of the source, behind marks of Markdown or not, may be item 十二, also where that line goes on a paragraph. */
const opensLine = (input: NumberInput, start: number): boolean => {
  const at = input.reading.sourceOf(start);
  const before = `${at <= REACH_LINE ? "\n" : ""}${input.source.slice(Math.max(0, at - REACH_LINE), at)}`.replace(LOOK_TAG, "");
  return /\n(?:[ \t\u3000>*_~+#-]|\d+[.)]|\[[ x]\])*$/u.test(before);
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
      isItem,
      opensLine: (at) => opensLine(input, at),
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
