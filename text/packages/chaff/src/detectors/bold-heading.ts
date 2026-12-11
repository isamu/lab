import type { Detector, Finding, MarkupHeading, ProseDocument } from "../plugin.ts";
import { findingAt, writtenHeadings } from "./markup-finding.ts";

const ATX_OPEN = /^#{1,6}[ \t]/u;

/** `{#id}` written after a heading's words. */
const withoutAttributes = (text: string): string => {
  const open = text.lastIndexOf("{");
  return text.endsWith("}") && open !== -1 ? text.slice(0, open).trimEnd() : text;
};

/** The closing `#`s of an ATX heading (`## Steps ##`), which need a blank before them. */
const withoutClosingHashes = (text: string): string => {
  const kept = [...text];
  const end = kept.findLastIndex((char) => char !== "#") + 1;
  return end < kept.length && /[ \t]/u.test(kept[end - 1] ?? "") ? kept.slice(0, end).join("").trimEnd() : text;
};

/** The words of a heading's written line, without its marks: `## **Steps** ##` is `**Steps**`. */
const wordsOf = (line: string): string => {
  const trimmed = line.trim();
  const opened = ATX_OPEN.test(trimmed) ? trimmed.replace(/^#+/u, "").trim() : trimmed;
  return withoutClosingHashes(withoutAttributes(opened)).trim();
};

/** The whole text inside one pair of ** or __ (*** too): no space just inside, no second pair within. */
const WHOLLY_BOLD = /^(\*{2,3}|_{2,3})(?=\S)((?:(?!\1).)*?\S)\1$/u;

/** A heading's written line, set wholly in bold: `## **重要なお知らせ**`, but not `## **重要**なお知らせ`. */
export const boldWholeText = (line: string): boolean => {
  const match = WHOLLY_BOLD.exec(wordsOf(line));
  return match !== null && !/[*_]{2}/u.test(match[2] ?? "");
};

/** Words in capitals (SCHEDULE A): how a printed contract sets its schedules, kept in bold when converted. Words without case never are. */
const inCapitals = (text: string): boolean => /\p{Lu}/u.test(text) && !/\p{Ll}/u.test(text);

const firstLine = (doc: ProseDocument, heading: MarkupHeading): string => doc.source.slice(heading.start, heading.end).split("\n", 1)[0] ?? "";

/** A count, not a density: a heading is bold already, so one in bold is a slip and a row of them is a template. */
export const boldHeading: Detector = (doc, options): Finding[] => {
  const marked = writtenHeadings(doc).filter((heading) => !inCapitals(heading.text) && boldWholeText(firstLine(doc, heading)));
  if (marked.length === 0 || marked.length < options.limit) return [];
  return marked.map((heading) => findingAt(doc, heading, { heading: heading.text, count: marked.length, limit: options.limit }));
};
