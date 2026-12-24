import { LATIN_LETTER } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";

const REACH_BEFORE = 6;
const DIGIT = /[0-9０-９]/u;
/** 2-8-12, 4/12 and 十〜十二: the last part of an address or a date, or the end of a range. */
const NUMBER_PART = /[\p{L}\p{N}][-‐‑–−－/／〜～~]$/u;

/** A label (図2) or a letter (A2) before a number, the hyphen of a longer number, or the number before it in a list (2、3、4分): it opens no range of about how many. */
export const isLabelled = (input: NumberInput, start: number): boolean => {
  const { approximateMarks, numberLabels, numberNames } = input.words;
  const before = input.reading.text.slice(Math.max(0, start - REACH_BEFORE), start).trimEnd();
  // 受付番号：12 is a number by name. 例：二、三人 is an example of how many.
  const unmarked = before.replace(/[:：]$/u, "").trimEnd();
  const isNumber = (character: string): boolean => DIGIT.test(character) || input.structure?.number?.(character) !== undefined;
  const isListed = approximateMarks.some((entry) => entry.pattern === before.slice(-1)) && isNumber(before.slice(-2, -1));
  return (
    isListed ||
    NUMBER_PART.test(before) ||
    LATIN_LETTER.test(before.slice(-1)) ||
    numberLabels.some((entry) => entry.position === "before" && before.endsWith(entry.pattern)) ||
    numberNames.some((entry) => unmarked.endsWith(entry.pattern))
  );
};
