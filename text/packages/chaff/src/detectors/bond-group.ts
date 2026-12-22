// A chemical group written after a bond, with the symbols of its elements (R is --H or a --CHO group, --CHO基). The capitals
// are a formula, not an acronym. Only the elements written with one capital letter, so a word in capitals (--QRS) is not read
// as a formula. Pure: the nouns (group, 基) come from the language's lexicon chemical-group-noun.
import { escapeRegExp } from "../orthography.ts";

type Span = { readonly start: number; readonly end: number };

/** The elements whose symbol is one capital letter. */
const ONE_LETTER_ELEMENTS = "BCFHIKNOPSUVWY";
const GROUP = `(?<=--)[${ONE_LETTER_ELEMENTS}](?:[${ONE_LETTER_ELEMENTS}]|\\d)+`;

/** The formulas right after a double hyphen and right before one of the nouns. */
export const bondGroupSpans = (text: string, nouns: readonly string[]): Span[] => {
  if (nouns.length === 0) return [];
  const pattern = new RegExp(String.raw`${GROUP}(?=[ \t]*(?:${nouns.map(escapeRegExp).join("|")})(?![A-Za-z]))`, "gu");
  return [...text.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
};
