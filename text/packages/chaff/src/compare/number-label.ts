import { LATIN_LETTER } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";

const REACH_BEFORE = 4;
const DIGIT = /[0-9０-９]/u;

/** A label (図2) or a letter (A2) before a number, or the number before it in a list (2、3、4分): it opens no range of about how many. */
export const isLabelled = (input: NumberInput, start: number): boolean => {
  const { approximateMarks, numberLabels } = input.words;
  const before = input.reading.text.slice(Math.max(0, start - REACH_BEFORE), start).trimEnd();
  const isNumber = (character: string): boolean => DIGIT.test(character) || input.structure?.number?.(character) !== undefined;
  const isListed = approximateMarks.some((entry) => entry.pattern === before.slice(-1)) && isNumber(before.slice(-2, -1));
  return isListed || LATIN_LETTER.test(before.slice(-1)) || numberLabels.some((entry) => entry.position === "before" && before.endsWith(entry.pattern));
};
