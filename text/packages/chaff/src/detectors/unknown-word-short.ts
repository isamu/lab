import { isKnownWord, stemsOf, type CheckedWord, type Speller } from "../spelling.ts";

/** A shorter word with two letters swapped is nearly always another word (teh), and unknown-word reads the longer ones with every kind of slip. */
export const SHORT_LENGTH = 4;

const LETTERS = /\p{L}+/gu;

/** The word with two neighbouring letters swapped, its first letter kept: slio gives silo and sloi, never lsio. */
const innerSwapsOf = (word: string): string[] =>
  [...Array(word.length - 1).keys()]
    .slice(1)
    .map((index) => `${word.slice(0, index)}${word.charAt(index + 1)}${word.charAt(index)}${word.slice(index + 2)}`)
    .filter((swap) => swap !== word);

/** Every word of a text in lower case, with the forms its endings come off to (silo of silos). */
const writtenForms = (text: string, speller: Speller): ReadonlySet<string> => {
  const words = new Set((text.match(LETTERS) ?? []).map((word) => word.toLowerCase()));
  return new Set([...words].flatMap((word) => [word, ...stemsOf(word, speller)]));
};

/** A four-letter word and the dictionary word it slips from. */
export type ShortSlip = CheckedWord & { readonly suggestion: string };

/**
 * The four-letter words the dictionary does not know that are a dictionary word with two letters swapped (slio for silo), when the
 * document writes that word too. One letter changed, added or left out reaches too many short words to say which was meant, and a
 * swap into a word the document never writes is as often a short name or a word of another language.
 */
export const shortSlips = (words: readonly CheckedWord[], text: string, speller: Speller): ShortSlip[] => {
  const candidates = words.flatMap(({ offset, word }) => {
    const twins = isKnownWord(word, speller) ? [] : innerSwapsOf(word).filter((swap) => speller.words.some((list) => list.has(swap)));
    return twins.length === 0 ? [] : [{ offset, word, twins }];
  });
  if (candidates.length === 0) return [];
  const written = writtenForms(text, speller);
  return candidates.flatMap(({ offset, word, twins }) => {
    const suggestion = twins.find((twin) => written.has(twin));
    return suggestion === undefined ? [] : [{ offset, word, suggestion }];
  });
};
