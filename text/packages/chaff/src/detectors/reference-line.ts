// A reference written as a line of its own, as a reading list or a FAQ's notes print them: in the author-date style,
// labelled as a reference, or a book's imprint under a note about it:
//
//   Rowe, K.L. (2004): “Notes on a series” Tech. Memo. QPV LRT 12, 40 pp.
//   Rowe, K.L., B.T. Marsh, 1981: Salt and Spray, Ann. QPV Acad. Sci., 12, 3, p. 10-22.
//   Rowe, Kate “Storms and Sailors” 2001 QPV-ZEN Publishers, Springfield
//   Reference: Storm Records 1900 to 2000, Technical Memorandum QPV LRT-5, 2004, Kate Rowe.
//   QPV-ZEN, Springfield, 2001, 286 pp.
//
// The words of the line are the cited work's (its series number, a journal's abbreviated title, a publisher's trade name),
// not the writer's. Also a report's catalogue number (WMO/TD-No. 560), cited in prose as it is printed. Pure.
import { escapeRegExp } from "../orthography.ts";

type Span = { readonly start: number; readonly end: number };

const SURNAME = String.raw`\p{Lu}[\p{L}'’-]*\p{Ll}[\p{L}'’-]*`;
/** The first author's initials after the surname (Rowe, K.L.), or a given name right before the quoted title (Rowe, Kate “…”). */
const FIRST_AUTHOR = new RegExp(String.raw`^${SURNAME}, ?(?:\p{Lu}\.(?:-?\p{Lu}\.)*(?=[\s,(])|\p{Lu}\p{Ll}+ [“"])`, "u");
const YEAR = /(?<!\d)(?:1[6-9]|20)\d{2}(?!\d)/u;
/** What a reference carries and a sentence about its author does not: a quoted title or a page. */
const PUBLICATION_MARKS: readonly RegExp[] = [/[“"]\p{L}/u, /\bpp?\. ?\d/u];
/** A book's length in pages (286 pp.), which closes an imprint. */
const PAGE_COUNT = /\d ?pp\./u;
/** A word in lower case, which an imprint (a publisher, a place, a year) does not have. */
const PROSE_WORD = /(?<![\p{L}\p{N}])\p{Ll}{4,}/u;

/** The line after a reference list's heading word and a colon (Reference: …), or the whole line when none opens it. */
const afterLabel = (line: string, label: RegExp | undefined): { readonly labelled: boolean; readonly rest: string } => {
  const found = label?.exec(line);
  return found === null || found === undefined ? { labelled: false, rest: line } : { labelled: true, rest: line.slice(found[0].length) };
};

const isImprint = (line: string): boolean => PAGE_COUNT.test(line) && !PROSE_WORD.test(line);

const isReferenceLine = (line: string, label: RegExp | undefined): boolean => {
  const { labelled, rest } = afterLabel(line, label);
  if (!YEAR.test(rest)) return false;
  return labelled || isImprint(rest) || (FIRST_AUTHOR.test(rest) && PUBLICATION_MARKS.some((mark) => mark.test(rest)));
};

/** headings: the words that head a reference list (reference-list-heading), which also label a single reference. */
export const referenceLineSpans = (source: string, headings: readonly string[]): Span[] => {
  const label = headings.length === 0 ? undefined : new RegExp(String.raw`^(?:${headings.map(escapeRegExp).join("|")}):[ \t]*(?=\S)`, "iu");
  return source.split("\n").reduce<{ spans: Span[]; start: number }>(
    (acc, line) => {
      if (isReferenceLine(line, label)) acc.spans.push({ start: acc.start, end: acc.start + line.length });
      acc.start += line.length + 1;
      return acc;
    },
    { spans: [], start: 0 },
  ).spans;
};

/** Capitals joined to a catalogue number by a hyphen (WMO/TD-No. 560): the number of a report as its publisher prints it. */
const CATALOGUE_NUMBER = /(?<![\p{L}\p{N}])\p{Lu}{2,}(?:\/\p{Lu}{2,})*-No\. ?\d+/gu;

export const catalogueNumberSpans = (text: string): Span[] =>
  [...text.matchAll(CATALOGUE_NUMBER)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
