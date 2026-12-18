// A number whose own predecessor is written where the tree does not read it, inside a line: "… in cash. 2.3 Notwithstanding …",
// "Section 4.12. Compliance. (a) The Company …". The numbers the tree did read are then not next to each other. Pure.
import { relabel, type LabelSpan } from "./unread-label.ts";

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/** A bare number (3) may be any number of the prose: a label has a dot, a bracket or a word (2.3, (b), Section 8). */
const IS_LABEL = /[.()[\]]|\p{L}/u;
const OPENS_WITH_WORD = /^\p{L}{2,}/u;

/**
 * The label inside a line, set out as one: after the end of a sentence or a clause, or after a run of spaces, and with its
 * own text after it. After a sentence a capital must follow; after a semicolon an item of a list goes on in lower case.
 * A label that opens with a word may follow the page number a table of contents ends an entry with (33 Section 4.14 …).
 */
const inlineLabel = (label: string): RegExp => {
  const escaped = escapeRegExp(label);
  const after = String.raw`(?![0-9A-Za-z(])\.?\s+`;
  const capital = String.raw`["“‘]?\p{Lu}`;
  const forms = [
    String.raw`[.:]["”’)]*\s+${escaped}${after}${capital}`,
    String.raw`;\s+(?:and\s+|or\s+)?${escaped}${after}\S`,
    String.raw`[ \t]{2,}${escaped}${after}${capital}`,
    ...(OPENS_WITH_WORD.test(label) ? [String.raw`\d\s+${escaped}${after}${capital}`] : []),
  ];
  return new RegExp(forms.join("|"), "u");
};

/** Whether the text between two numbered nodes writes, inside a line, the number right before the later one's. */
export const predecessorWrittenInline = (source: string, previous: LabelSpan, current: LabelSpan): boolean => {
  if (current.ordinal < 2 || current.start <= previous.start) return false;
  const label = relabel(current.label, current.ordinal)?.(current.ordinal - 1);
  if (label === undefined || !IS_LABEL.test(label)) return false;
  return inlineLabel(label).test(source.slice(previous.start, current.start));
};

const lineStartAt = (source: string, at: number): number => source.lastIndexOf("\n", at - 1) + 1;

const indentAt = (source: string, at: number): string => /^[ \t]*/u.exec(source.slice(lineStartAt(source, at)))?.[0] ?? "";

/**
 * Whether the later number goes on with the run outside an indented list: it stands further out than the one before, and
 * the number before it stands at its own indentation earlier ("2.  Motivation", its items "   1." to "   6.", "3.  Terminology").
 */
export const resumesOuterRun = (source: string, previous: LabelSpan, current: LabelSpan): boolean => {
  const indent = indentAt(source, current.start);
  if (current.ordinal < 2 || indentAt(source, previous.start).length <= indent.length) return false;
  const label = relabel(current.label, current.ordinal)?.(current.ordinal - 1);
  if (label === undefined) return false;
  return new RegExp(String.raw`^${indent}${escapeRegExp(label)}(?![0-9A-Za-z])`, "mu").test(source.slice(0, previous.start));
};
