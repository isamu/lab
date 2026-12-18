// name-variant: two forms of a name that the place itself explains: a form inside the title of a cited work, the two forms
// set side by side, and a name with "&" beside the words without it. Pure.
import type { Found } from "./name-variant-two-things.ts";

/** An entry of a list of references opens with its key ("[RFC4122]  Leach, P., …"). */
const ENTRY_KEY = /^\s*(?:[-*]\s+)?\[[^\]\n]+\]\s/u;
const BLANK_LINE = /\n[ \t]*\n/u;

const paragraphAround = (source: string, offset: number): { readonly start: number; readonly text: string } => {
  const before = source.slice(0, offset).split(BLANK_LINE).at(-1) ?? "";
  const after = source.slice(offset).split(BLANK_LINE, 1)[0] ?? "";
  return { start: offset - before.length, text: before + after };
};

const STRAIGHT_QUOTE = /"/gu;

const isInsideQuotes = (text: string, at: number): boolean => {
  const before = text.slice(0, at);
  if (before.lastIndexOf("“") > before.lastIndexOf("”")) return text.includes("”", at);
  return (before.match(STRAIGHT_QUOTE)?.length ?? 0) % 2 === 1 && text.includes('"', at);
};

/** Whether the form stands in the quoted title of a reference entry, which keeps the spelling it was published with. */
export const isInCitedTitle = (source: string, offset: number): boolean => {
  const paragraph = paragraphAround(source, offset);
  return ENTRY_KEY.test(paragraph.text) && isInsideQuotes(paragraph.text, offset - paragraph.start);
};

const SPACE = /\s+/u;
const PUNCTUATION = /[^\p{L}\p{N}]/gu;
const bare = (word: string): string => word.replace(PUNCTUATION, "").toLowerCase();

/**
 * Whether the word that holds the form follows the same word in its other spelling and a conjunction ("X-RateLimit-Reset
 * and X-Rate-Limit-Reset"): no one joins a name to itself by a slip, so the sentence is about the two spellings.
 */
export const isBesideOtherForm = (source: string, offset: number, conjunctions: readonly string[]): boolean => {
  const lineStart = source.lastIndexOf("\n", offset - 1) + 1;
  const words = source.slice(lineStart, offset).split(SPACE);
  const [other = "", joiner = "", head = ""] = words.slice(-3);
  if (!conjunctions.includes(joiner)) return false;
  const word = head + (/^\S+/u.exec(source.slice(offset))?.[0] ?? "");
  return bare(other) !== "" && bare(other) === bare(word);
};

const AMPERSAND_WORD = /\s&\s/u;

/** Whether one form joins its words with "&" and the other sets them side by side: an office and a field, two names. */
const isAmpersandPair = (found: Found): boolean => AMPERSAND_WORD.test(found.name) !== AMPERSAND_WORD.test(found.usual);

/** Whether a spelling variant is explained by where it stands. */
export const isExplainedInPlace = (source: string, found: Found, conjunctions: readonly string[]): boolean =>
  found.kind === "spelling" && (isAmpersandPair(found) || isBesideOtherForm(source, found.offset, conjunctions) || isInCitedTitle(source, found.offset));
