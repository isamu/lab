// Letters defined in place by a sentence or a mark rather than by brackets after a name:
//
//   QPV is Lerwick’s Quay Port Village system     the letters, a copula (is, is the), then a name whose initials spell them
//   the harbour log (or HARLOG)                   a description, then the letters as its other name in brackets
//   “QPV” = Quay Port Village                     the quoted letters, an equals sign, then a name whose initials spell them
//
// The words (is, or) come from the language's lexicons acronym-copula and definition-alternative. Pure.
import { escapeRegExp } from "../orthography.ts";
import { abbreviates, namesAcronym, type ExpandedAt } from "./acronym-expansion.ts";

export type StatementWords = { readonly copulas: readonly string[]; readonly alternatives: readonly string[] };

/** How far after the letters the name is read. */
const REACH = 80;
/** A name: capitalised words, with short joining words between them (Analysis and Forecast, Point of View). */
const NAME = String.raw`(?<name>\p{Lu}[\p{L}-]*(?:\s+(?:\p{Ll}{1,3}\s+)*\p{Lu}[\p{L}-]*)*)`;
/** The owner of the name before it (NOAA’s, Lerwick's). */
const OWNER = String.raw`(?:[\p{L}\p{N}.&-]+[’']s\s+)?`;
const QUOTED_EQUALS = new RegExp(String.raw`^["”’']\s*[=＝]\s*${NAME}`, "u");
const CLOSES = /^\s*[)）]/u;

const oneOf = (words: readonly string[]): string =>
  words
    .toSorted((left, right) => right.length - left.length)
    .map(escapeRegExp)
    .join("|");

const namedBy = (pattern: RegExp, after: string, acronym: string): boolean => {
  const name = pattern.exec(after)?.groups?.["name"];
  return name !== undefined && namesAcronym(name, acronym);
};

const otherNameAt = (opened: RegExp | undefined, body: string, acronym: string, at: number): boolean => {
  const bracket = opened?.exec(body.slice(Math.max(0, at - REACH), at));
  if (bracket === null || bracket === undefined || !CLOSES.test(body.slice(at + acronym.length, at + acronym.length + REACH))) return false;
  return abbreviates(body.slice(0, at - bracket[0].length), acronym);
};

/** Whether the letters at at are defined by one of the three forms. Built once from the lexicons, called for each acronym. */
export const statedAt = (words: StatementWords): ExpandedAt => {
  const copula = words.copulas.length === 0 ? undefined : new RegExp(String.raw`^\s+(?:${oneOf(words.copulas)})\s+${OWNER}${NAME}`, "u");
  const opened = words.alternatives.length === 0 ? undefined : new RegExp(String.raw`[(（]\s*(?:${oneOf(words.alternatives)})\s+$`, "iu");
  return (body, acronym, at) => {
    const after = body.slice(at + acronym.length, at + acronym.length + REACH);
    return (copula !== undefined && namedBy(copula, after, acronym)) || namedBy(QUOTED_EQUALS, after, acronym) || otherNameAt(opened, body, acronym, at);
  };
};
