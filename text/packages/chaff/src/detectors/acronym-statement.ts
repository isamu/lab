// Letters defined in place by a sentence or a mark rather than by brackets after a name:
//
//   QPV is Lerwick’s Quay Port Village system     the letters, a copula (is, is the), then a name whose initials spell them
//   the harbour log (or HARLOG)                   a description, then the letters as its other name in brackets
//   “QPV” = Quay Port Village                     the quoted letters, an equals sign, then a name whose initials spell them
//   2*QSS bytes (where QSS is the size …)         a lead after a bracket or a comma, the letters, a copula, then any words
//
// The words (is, or, where) come from the language's lexicons acronym-copula, definition-alternative and
// symbol-definition-lead. Pure.
import { escapeRegExp } from "../orthography.ts";
import { abbreviates, namesAcronym, type ExpandedAt } from "./acronym-expansion.ts";

export type StatementWords = { readonly copulas: readonly string[]; readonly alternatives: readonly string[]; readonly leads?: readonly string[] };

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

/** A clause that says what the letters stand for (2*QSS bytes (where QSS is the size …)): the lead after a bracket or a comma. */
const ledAt = (lead: RegExp | undefined, copula: RegExp | undefined, body: string, acronym: string, at: number): boolean =>
  lead !== undefined &&
  copula !== undefined &&
  lead.test(body.slice(Math.max(0, at - REACH), at)) &&
  copula.test(body.slice(at + acronym.length, at + acronym.length + REACH));

/** Whether the letters at at are defined by one of the four forms. Built once from the lexicons, called for each acronym. */
export const statedAt = (words: StatementWords): ExpandedAt => {
  const copula = words.copulas.length === 0 ? undefined : new RegExp(String.raw`^\s+(?:${oneOf(words.copulas)})\s+${OWNER}${NAME}`, "u");
  const opened = words.alternatives.length === 0 ? undefined : new RegExp(String.raw`[(（]\s*(?:${oneOf(words.alternatives)})\s+$`, "iu");
  const leads = words.leads ?? [];
  const lead = leads.length === 0 ? undefined : new RegExp(String.raw`[(（,，]\s*(?:${oneOf(leads)})\s+$`, "iu");
  const said = words.copulas.length === 0 ? undefined : new RegExp(String.raw`^\s+(?:${oneOf(words.copulas)})\s+\S`, "u");
  return (body, acronym, at) => {
    const after = body.slice(at + acronym.length, at + acronym.length + REACH);
    return (
      (copula !== undefined && namedBy(copula, after, acronym)) ||
      namedBy(QUOTED_EQUALS, after, acronym) ||
      otherNameAt(opened, body, acronym, at) ||
      ledAt(lead, said, body, acronym, at)
    );
  };
};
