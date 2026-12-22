// Two acronyms joined by a hyphen (QPV-HDK) in a paragraph that also writes them as a pair (QPV or HDK, QPVやHDK): the joined
// form pairs the two, and the two carry the findings on their own. Joined acronyms the paragraph does not pair (the QPV-HDK
// link … the QPV gate and the HDK store) may be one name and still count. Pure: the joiners come from the language's lexicon
// enumeration-joiner.
import { escapeRegExp } from "../orthography.ts";

type Span = { readonly start: number; readonly end: number };

// Latin letters and digits only: kana and kanji may touch the letters (QPV-HDKの組).
const EDGE_BEFORE = String.raw`(?<![A-Za-z0-9_&-])`;
const EDGE_AFTER = String.raw`(?![A-Za-z0-9_&-])`;
const COMPOUND = new RegExp(String.raw`${EDGE_BEFORE}(?<first>[A-Z]{2,})-(?<second>[A-Z]{2,})${EDGE_AFTER}`, "gu");
const PARAGRAPH_BREAK = /\n[ \t]*\n/gu;

/** The paragraph around at: from the blank line before it to the blank line after it. */
const paragraphAt = (source: string, breaks: readonly Span[], at: number): string => {
  const start = breaks.findLast((gap) => gap.end <= at)?.end ?? 0;
  const end = breaks.find((gap) => gap.start >= at)?.start ?? source.length;
  return source.slice(start, end);
};

const pairPattern = (first: string, second: string, joiners: string): RegExp =>
  new RegExp(String.raw`${EDGE_BEFORE}(?:${first}\s*(?:${joiners})\s*${second}|${second}\s*(?:${joiners})\s*${first})${EDGE_AFTER}`, "u");

/** The joined forms whose paragraph also writes their two parts as a pair. */
export const pairedCompoundSpans = (source: string, joiners: readonly string[]): Span[] => {
  if (joiners.length === 0) return [];
  const alternatives = joiners.map(escapeRegExp).join("|");
  const breaks = [...source.matchAll(PARAGRAPH_BREAK)].map((gap) => ({ start: gap.index, end: gap.index + gap[0].length }));
  return [...source.matchAll(COMPOUND)].flatMap((match) => {
    const first = match.groups?.["first"] ?? "";
    const second = match.groups?.["second"] ?? "";
    const paired = first !== second && pairPattern(first, second, alternatives).test(paragraphAt(source, breaks, match.index));
    return paired ? [{ start: match.index, end: match.index + match[0].length }] : [];
  });
};
