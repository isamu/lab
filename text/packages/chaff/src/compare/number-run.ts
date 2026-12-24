import type { StructurePatterns } from "../plugin.ts";
import { matchAt } from "./number-pattern.ts";

/** Digits and words of magnitude written on without a gap: 2万5千, 3億1143万. It ends in the text at end. */
export type NumberRun = { readonly value: number; readonly end: number };

const DIGITS = "[0-9０-９][0-9０-９,，]*";
/** A run this long is no amount; the limit keeps each number's reading short. */
const MOST_PARTS = 8;
const RUN = new RegExp(`${DIGITS}(?:\\p{Lo}{1,2}${DIGITS}){1,${String(MOST_PARTS)}}\\p{Lo}{0,2}`, "uy");
const LAST_LETTER = /\p{Lo}$/u;
/** 1万2、3千円 is twelve or thirteen thousand: the 2 is not the end of a number. */
const NEXT_FIGURE = /[、，][0-9０-９]/uy;

/** The longest run that starts at a number and that the language reads as one. opensWord: whether what ends it starts a longer word (千葉). */
export const numberRunAt = (
  text: string,
  start: number,
  structure: StructurePatterns | undefined,
  opensWord: (start: number, end: number) => boolean,
): NumberRun | undefined => {
  const written = matchAt(RUN, text, start)?.[0];
  if (written === undefined || structure?.number === undefined) return undefined;
  const lengths = Array.from(written, (_, index) => written.length - index);
  const end = lengths
    .map((length) => start + length)
    .find(
      (at) =>
        !/[,，]$/u.test(text.slice(start, at)) && /\p{Lo}[^\p{Lo}]/u.test(text.slice(start, at)) && structure.number?.(text.slice(start, at)) !== undefined,
    );
  if (end === undefined || matchAt(NEXT_FIGURE, text, end) !== null) return undefined;
  if (LAST_LETTER.test(text.slice(start, end)) && opensWord(end - 1, end)) return undefined;
  // 2万5 of 2万5.5: the number goes on.
  if (/^[.．]?[0-9０-９]/u.test(text.slice(end))) return undefined;
  const value = structure.number(text.slice(start, end));
  return value === undefined || !Number.isSafeInteger(value) ? undefined : { value, end };
};
