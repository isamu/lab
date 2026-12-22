// A section whose last sentence is a lead-in stopping at a colon on a word that leaves it unfinished ("The steps differ if
// you are:"), cut off by the next heading of the same or a higher level: what completes it was never written, or was lost.
// A lead-in that ends complete ("as follows:") may introduce the next sections, and a deeper heading after it is what it
// introduces (the cases as subsections), as is a next heading in quotation marks (a statute quoting the sections of an act
// after "provided that:"). Which words leave a sentence unfinished is the language's word list. Pure.
import type { MarkupHeading, Span } from "../plugin.ts";
import { opensSubsection } from "./heading-number.ts";

const COLONS = new Set([":", "："]);
const NOT_LETTER = /[^\p{L}]/u;

/** The word a line ends on right before its closing colon, in lower case; undefined when the line does not end so. */
const wordBeforeColon = (line: string): string | undefined =>
  COLONS.has(line.at(-1) ?? "") ? line.slice(0, -1).split(NOT_LETTER).at(-1)?.toLowerCase() : undefined;
/** Lines that are not a paragraph: a list item, a table row or a quotation, indented code, a code fence. */
const LIST_TABLE_OR_QUOTE = /^\s*(?:[-*+|>]|\d+[.)]\s)/u;
const INDENTED = /^(?: {4}|\t)/u;
const FENCE = /^\s*(?:`{3}|~{3})/u;
const LINES = /[^\n]+/gu;

const isParagraph = (line: string): boolean => !LIST_TABLE_OR_QUOTE.test(line) && !INDENTED.test(line) && !FENCE.test(line);

/** The last non-blank line of a section's body, with where it starts, when the body ends outside a code fence. */
const lastLineOf = (source: string, start: number, end: number): Span | undefined => {
  const lines = [...source.slice(start, end).matchAll(LINES)].filter((line) => line[0].trim() !== "");
  const last = lines.at(-1);
  if (last === undefined || lines.filter((line) => FENCE.test(line[0])).length % 2 === 1) return undefined;
  return { start: start + last.index, end: start + last.index + last[0].trimEnd().length };
};

const OPENING_QUOTES = new Set(['"', "“", "'", "‘", "「", "『"]);

const opensQuotation = (heading: MarkupHeading | undefined): boolean => OPENING_QUOTES.has(heading?.text.trimStart().at(0) ?? "");

const endsTheSection = (heading: MarkupHeading, next: MarkupHeading | undefined): boolean =>
  next === undefined || next.depth < heading.depth || (next.depth === heading.depth && !opensSubsection(heading.text, next.text) && !opensQuotation(next));

/** The lead-in lines (a section's last line, stopping at a colon on an unfinishing word) that the next heading or the end cuts off. */
export const emptyLeadIns = (source: string, headings: readonly MarkupHeading[], unfinishingEnds: ReadonlySet<string>): Span[] =>
  headings.flatMap((heading, index) => {
    const next = headings[index + 1];
    if (!endsTheSection(heading, next)) return [];
    const line = lastLineOf(source, heading.end, next?.start ?? source.length);
    if (line === undefined) return [];
    const text = source.slice(line.start, line.end);
    const lastWord = wordBeforeColon(text);
    return lastWord !== undefined && unfinishingEnds.has(lastWord) && isParagraph(text) ? [line] : [];
  });
