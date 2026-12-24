import { powerBetween } from "./exact-number.ts";
import { GAP } from "./number-pattern.ts";
import { sharedValues } from "./shared-lead.ts";

/** The 二 of 二〜三分 or 二、三分: where it is and how many it says, in the unit of the number after it. */
export type SpelledOpening = {
  readonly start: number;
  readonly end: number;
  readonly value: number;
  /** What the number behind it is in full, in 十二、三人. */ readonly closing?: number;
};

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
  /** Whether no word is known here (tables, quotes). 十二 is a number there too; the 一 of 唯一 may be none. */
  readonly isUntagged: (at: number) => boolean;
  /** Whether the number that starts here has a label before it (図二) or is one of a list (二、三、四日). */
  readonly isLabelled: (at: number) => boolean;
  /** The same, or 第 stands before it. */
  readonly isItemName: (at: number) => boolean;
  /** Whether the number at a place can open a pair, and is no item of a list. */
  readonly isPair: (at: number, value: number) => boolean;
  /** Whether the closing quantity is a place on the calendar, the clock or in a building (三月, 三階). */
  readonly hasPositionUnit: boolean;
  /** Whether the number that starts here numbers an item. */
  readonly isItem: (at: number, value: number) => boolean;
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
  const approximate = approximateMarks === "" ? null : new RegExp(`(?:${approximateMarks})${GAP}$`, "u").exec(before);
  return approximate === null ? undefined : { start: from + approximate.index, isRange: false };
};

/** The number in words that starts at the closing quantity, as far as the language reads it. */
const closingWords = ({ text, closing, number }: SpelledInput): string => {
  const lengths = Array.from({ length: REACH }, (_, index) => REACH - index);
  const length = lengths.find(
    (size) => /^\p{Lo}+$/u.test(text.slice(closing.start, closing.start + size)) && number(text.slice(closing.start, closing.start + size)) === closing.value,
  );
  return length === undefined ? "" : text.slice(closing.start, closing.start + length);
};

/**
 * 二〜三万円, 二十〜三十万円 and 二〜三万五千円 write 万 once for both. The part of the closing number that is more than the
 * opening is counted with it: 三 in 三万, 三十五 in 三十五万.
 */
const sharedPower = (input: SpelledInput, value: number): number => {
  const words = closingWords(input);
  const starts = Array.from(words, (_, index) => input.number(words.slice(0, index + 1)));
  const powers = starts.flatMap((coefficient, index) =>
    coefficient === undefined || value >= coefficient
      ? []
      : starts.slice(index + 1).map((longer) => (longer === undefined ? 0 : (powerBetween(longer, coefficient) ?? 0))),
  );
  return Math.max(0, ...powers);
};

/**
 * 二、三分 names two numbers in a row. The 二 of 図二、 is a label, of 「二、」 behind an
 * item 「一、」 an item, and 二、三、四日 is a list.
 */
const isApproximate = (input: SpelledInput, start: number, value: number): boolean => {
  const before = input.text.charAt(start - 1);
  const isOpen = input.number(before) === undefined && !input.isLabelled(start) && !input.isItem(start, value);
  return isOpen && input.number(input.text.charAt(input.closing.start)) === value + 1;
};

/** 十二、三人 is twelve or thirteen: both share the ten. */
const sharedOpening = (input: SpelledInput, start: number, end: number): SpelledOpening | undefined => {
  const number = input.number(input.text.slice(start, end)) ?? 0;
  if (input.isItemName(start) || !input.isPair(start, number) || input.isItem(start, number) || input.hasPositionUnit) return undefined;
  const parts = { lead: input.text.slice(start, end - 1), last: input.text.slice(end - 1, end), closing: closingWords(input) };
  const values = sharedValues(parts, input.number);
  return values === undefined ? undefined : { start, end, value: values.opening, closing: values.closing };
};

export const spelledOpening = (input: SpelledInput): SpelledOpening | undefined => {
  if (!LETTER.test(input.text.charAt(input.closing.start))) return undefined;
  const mark = markBefore(input);
  if (mark === undefined) return undefined;
  const starts = Array.from({ length: LONGEST }, (_, index) => mark.start - LONGEST + index).filter((start) => start >= 0);
  const start = starts.find((at) => input.number(input.text.slice(at, mark.start)) !== undefined);
  const value = start === undefined ? undefined : input.number(input.text.slice(start, mark.start));
  if (start === undefined || value === undefined || !LETTER.test(input.text.charAt(start))) return undefined;
  const isShared = !mark.isRange && mark.start - start > 1;
  if (!input.startsWord(start) && !(isShared && input.isUntagged(start))) return undefined;
  if (isShared) return sharedOpening(input, start, mark.start);
  if (!mark.isRange && !isApproximate(input, start, value)) return undefined;
  return { start, end: mark.start, value: value * 10 ** sharedPower(input, value) };
};
