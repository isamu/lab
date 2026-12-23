import type { Atom, Extraction } from "./atom.ts";
import { withLowerFirst } from "./proper-nouns.ts";

/** A whole word in small letters. A piece of one is no evidence: don of don't, james of james_smith, openAI. */
const SMALL_LETTER_WORD = /(?<![\p{L}\p{M}\p{N}_'’@/.-])\p{Ll}[\p{Ll}\p{M}]*(?![\p{L}\p{M}\p{N}_'’@/-]|\.[\p{L}\p{N}])/gu;

export const smallLetterWords = (text: string): ReadonlySet<string> => new Set(text.match(SMALL_LETTER_WORD) ?? []);

/** Whether the word, capitalised here, is written in small letters there. eBay has no capital to have opened with. */
const isWrittenSmall = (word: string, other: Extraction): boolean => {
  const lowered = withLowerFirst(word);
  return lowered !== word && other.lowerCase.has(lowered);
};

/**
 * The changes left once a common word that only opened a sentence is set aside: "Rinse your bike" rewritten as "then
 * rinse your bike". The other document writing the word in lower case is what shows it. How the word looks is not
 * enough: Amazon, Grace and August are words too, and dropping one must be reported. A word this document also
 * capitalises elsewhere is a name here.
 */
export const withoutOpenedWords = (changes: readonly Atom[], own: Extraction, other: Extraction): Atom[] => {
  const named = new Set(own.atoms.filter((atom) => atom.kind === "name" && atom.opens !== true).map((atom) => atom.text));
  return changes.filter((atom) => atom.opens !== true || named.has(atom.text) || !isWrittenSmall(atom.text, other));
};
