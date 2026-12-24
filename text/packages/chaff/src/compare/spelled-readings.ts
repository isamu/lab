import { groupsOf } from "./number-currency.ts";
import { isItemName, isLabelled } from "./number-label.ts";
import { wordsPattern } from "./number-pattern.ts";
import type { NumberInput, NumberReading } from "./number-reading.ts";
import { MARKS } from "./range-ends.ts";
import { isCalendarUnit } from "./shared-lead.ts";
import { spelledOpening } from "./spelled-opening.ts";

const INDENT = 16;
const SENTENCE_MARK = /[\s(（「:：]/u;

/** 参加者は十二、三人, 参加者は、十二、三人 and 参加者（十二、三人）: a sentence goes on into the number on its line. */
const isInSentence = (input: NumberInput, start: number): boolean => {
  const { text, sourceOf } = input.reading;
  const marks = input.words.approximateMarks.map((entry) => entry.pattern);
  const before = Array.from(text.slice(Math.max(0, start - INDENT), start)).toReversed();
  const width = before.findIndex((character) => !SENTENCE_MARK.test(character) && !marks.includes(character));
  const last = before[width] ?? "";
  const isNumber = width > 0 && input.structure?.number?.(last) !== undefined;
  return /^\p{L}$/u.test(last) && !isNumber && !/\n|<br/iu.test(input.source.slice(sourceOf(start - 1 - width), sourceOf(start)));
};

/** The numbers in words that open a line with a mark behind them (一、 二、): the items of a list. */
const itemNumbers = (text: string, marks: string, number: (text: string) => number | undefined): ReadonlySet<number> =>
  marks === ""
    ? new Set()
    : new Set([...text.matchAll(new RegExp(`(?:^|[\\n|])[ \\t]*(\\p{Lo}{1,3})(?:${marks})`, "gu"))].flatMap((match) => number(match[1] ?? "") ?? []));

const numbersBefore = (text: string, marks: string, number: (text: string) => number | undefined): ReadonlySet<number> =>
  new Set([...text.matchAll(new RegExp(`(?<!\\p{L})(\\p{Lo}{1,3})(?:${marks})`, "gu"))].flatMap((match) => number(match[1] ?? "") ?? []));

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
  /** 十二、 is an item where the document has an 十一、 or 十三、 that no word stands before. */
  const neighbours = approximateMarks === "" ? new Set<number>() : numbersBefore(text, approximateMarks, number);
  const isPair = (start: number, value: number): boolean => isInSentence(input, start) || ![value - 1, value + 1].some((other) => neighbours.has(other));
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
      isPair,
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
