import { powerBetween } from "./exact-number.ts";
import { GAP } from "./number-pattern.ts";

/** The 二 of 二〜三分 or 二、三分: where it is and how many it says, in the unit of the number after it. */
export type SpelledOpening = { readonly start: number; readonly end: number; readonly value: number };

export type SpelledInput = {
  readonly text: string;
  /** Where the quantity that ends the range starts, and its value. */
  readonly closing: { readonly start: number; readonly value: number };
  readonly number: (text: string) => number | undefined;
  /** Patterns of the marks of a range (〜) and of two numbers in a row that say about how many (、). */
  readonly rangeMarks: string;
  readonly approximateMarks: string;
  /** Whether a word starts here, so that the 一 of 唯一 is none. */
  readonly startsWord: (at: number) => boolean;
};

/** 二十五〜: the longest number in words looked for before a mark. */
const LONGEST = 6;
const REACH = 12;
const LETTER = /^\p{Lo}$/u;

type Mark = { readonly start: number; readonly isRange: boolean };

const markBefore = ({ text, closing, rangeMarks, approximateMarks }: SpelledInput): Mark | undefined => {
  const from = Math.max(0, closing.start - REACH);
  const before = text.slice(from, closing.start);
  const range = new RegExp(`${GAP}(?:${rangeMarks})${GAP}$`, "u").exec(before);
  if (range !== null) return { start: from + range.index, isRange: true };
  const approximate = approximateMarks === "" ? null : new RegExp(`(?:${approximateMarks})$`, "u").exec(before);
  return approximate === null ? undefined : { start: from + approximate.index, isRange: false };
};

/** 二〜三万円 writes 万 once for both. */
const sharedPower = (input: SpelledInput, value: number): number => {
  const leading = input.number(input.text.charAt(input.closing.start));
  const isShared = leading !== undefined && value < leading;
  return isShared ? (powerBetween(input.closing.value, leading) ?? 0) : 0;
};

/** 二、三分 names two numbers in a row. At the start of a line 「一、」 numbers an item. */
const isApproximate = (input: SpelledInput, start: number, value: number): boolean => {
  const before = input.text.charAt(start - 1);
  const isOpen = before !== "" && before !== "\n";
  // The 二 of 十二、三人 is the end of twelve.
  return isOpen && input.number(before) === undefined && input.number(input.text.charAt(input.closing.start)) === value + 1;
};

export const spelledOpening = (input: SpelledInput): SpelledOpening | undefined => {
  if (!LETTER.test(input.text.charAt(input.closing.start))) return undefined;
  const mark = markBefore(input);
  if (mark === undefined) return undefined;
  const longest = mark.isRange ? LONGEST : 1;
  const starts = Array.from({ length: longest }, (_, index) => mark.start - longest + index).filter((start) => start >= 0);
  const start = starts.find((at) => input.number(input.text.slice(at, mark.start)) !== undefined);
  const value = start === undefined ? undefined : input.number(input.text.slice(start, mark.start));
  if (start === undefined || value === undefined || !LETTER.test(input.text.charAt(start)) || !input.startsWord(start)) return undefined;
  if (!mark.isRange && !isApproximate(input, start, value)) return undefined;
  return { start, end: mark.start, value: value * 10 ** sharedPower(input, value) };
};
