import { longerUnitReader } from "./longer-unit.ts";
import { groupsOf } from "./number-currency.ts";
import { isLabelled } from "./number-label.ts";
import { wordsPattern } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";
import type { NumberReading } from "./read-number.ts";
import { MARKS } from "./range-ends.ts";
import { spelledOpening } from "./spelled-opening.ts";

/** The numbers in words that open a line with a mark behind them (一、 二、): the items of a list. */
const itemNumbers = (text: string, marks: string, number: (text: string) => number | undefined): ReadonlySet<number> =>
  marks === ""
    ? new Set()
    : new Set([...text.matchAll(new RegExp(`(?:^|\\n)(\\p{Lo}{1,3})(?:${marks})`, "gu"))].flatMap((match) => number(match[1] ?? "") ?? []));

/** How far behind the start of a number its unit is looked for. */
const LONGEST_AMOUNT = 24;

/** The openings in words of ranges whose end the structure reader took: the 二 of 二〜三分. */
export const spelledOpenings = (input: NumberInput): NumberReading[] => {
  const { text, at, sourceOf } = input.reading;
  const number = input.structure?.number;
  if (number === undefined) return [];
  const { joiners, approximateMarks: marks, currencies } = input.words;
  const rangeMarks = wordsPattern([...MARKS, ...joiners.map((entry) => entry.pattern)]);
  const approximateMarks = wordsPattern(marks.map((entry) => entry.pattern));
  const items = itemNumbers(text, approximateMarks, number);
  const groups = groupsOf(currencies);
  const isItem = (start: number, itemValue: number): boolean =>
    (start === 0 || text.charAt(start - 1) === "\n") && (itemValue === 1 || items.has(itemValue - 1));
  const startsWord = (start: number): boolean => input.wordEnds.has(sourceOf(start)) && !input.isTaken(sourceOf(start));
  const longerUnitAt = longerUnitReader(input);
  return [...input.quantities].flatMap(([start, { value, unit }]): NumberReading[] => {
    const found = spelledOpening({
      text,
      closing: { start: at(start), value },
      number,
      rangeMarks,
      approximateMarks,
      startsWord,
      isLabelled: (at) => isLabelled(input, at),
      isItem,
    });
    if (found === undefined) return [];
    const own = String(found.value);
    const [from, end] = [sourceOf(found.start), sourceOf(found.end - 1) + 1];
    const unitAt = text.slice(at(start), at(start) + LONGEST_AMOUNT).indexOf(unit);
    const longerUnit = unitAt === -1 ? undefined : longerUnitAt([at(start) + unitAt], unit);
    return [{ value: own, bareValue: own, unit, longerUnit, isPutTogether: true, currency: groups.get(unit), start: from, end }];
  });
};
