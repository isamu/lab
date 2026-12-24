import { LATIN_LETTER } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";

const REACH_BEFORE = 6;
const DIGIT = /[0-9０-９]/u;
/** The hyphen of 2-8-12 and A-12. 収支は－2 has a minus. */
const HYPHEN_END = /[-‐‑–−－]$/u;
/** 4/12 and 十〜十二: the end of a date or a range. The slash of 所要時間／二、三分 is a colon. */
const END_MARK = /[/／〜～~]$/u;

/** Whether 第 stands before a place. 次第 and 落第 end in it and count nothing. */
export const endsInOrdinal = (before: string, prefixes: NumberInput["words"]["ordinalPrefixes"]): boolean => {
  const longest = prefixes.filter((entry) => before.endsWith(entry.pattern)).toSorted((left, right) => right.pattern.length - left.pattern.length)[0];
  return longest !== undefined && longest.group === undefined;
};

/** A label (図2) or a letter (A2) before a number, the hyphen of a longer number, or the number before it in a list (2、3、4分): it opens no range of about how many. */
export const isLabelled = (input: NumberInput, start: number): boolean => {
  const { approximateMarks, numberLabels, numberNames } = input.words;
  const before = input.reading.text.slice(Math.max(0, start - REACH_BEFORE), start).trimEnd();
  // 受付番号：12 is a number by name. 例：二、三人 is an example of how many.
  const unmarked = before.replace(/[:：]$/u, "").trimEnd();
  const isNumber = (character: string): boolean => DIGIT.test(character) || input.structure?.number?.(character) !== undefined;
  const last = before.slice(-2, -1);
  const isListed = approximateMarks.some((entry) => entry.pattern === before.slice(-1)) && isNumber(last);
  return (
    isListed ||
    (END_MARK.test(before) && isNumber(last)) ||
    (HYPHEN_END.test(before) && (isNumber(last) || LATIN_LETTER.test(last))) ||
    LATIN_LETTER.test(before.slice(-1)) ||
    numberLabels.some((entry) => entry.position === "before" && before.endsWith(entry.pattern)) ||
    numberNames.some((entry) => unmarked.endsWith(entry.pattern))
  );
};

/** 第十二、三人 is item 12, though 第二、三章 is chapters 2 and 3. */
export const isItemName = (input: NumberInput, start: number): boolean =>
  isLabelled(input, start) || endsInOrdinal(input.reading.text.slice(Math.max(0, start - REACH_BEFORE), start).trimEnd(), input.words.ordinalPrefixes);
