// Where a sentence's kanji runs are not words the writer ran together: a numbered entry of a reference list, and a table a converter
// flattened into one sentence. Pure.
import { isFlattenedTable } from "./sentence-parts.ts";
import { isBibliographyEntry } from "./bibliography-entry.ts";
import type { Sentence } from "../plugin.ts";

/** An entry of a numbered reference list (- [51]  全国学校図書協議会．…). */
const NUMBERED_ENTRY = /^[ \t]*(?:[-*+][ \t]+)?\[\d{1,4}\][ \t\u3000]/u;
/** A field the entry closes with a full-width period, and the address that says where it was read. */
const CLOSED_FIELD = /．/u;
const ADDRESS = /https?:\/\//u;

const lineOf = (source: string, offset: number): string => {
  const end = source.indexOf("\n", offset);
  return source.slice(source.lastIndexOf("\n", offset - 1) + 1, end === -1 ? source.length : end);
};

/** Whether a line is an entry of a numbered reference list. The sentence splitter cuts it at the periods between its fields. */
export const isNumberedReference = (line: string): boolean => NUMBERED_ENTRY.test(line) && CLOSED_FIELD.test(line) && ADDRESS.test(line);

/** Whether the sentence is, or is a field of, a bibliographic entry. */
export const inBibliographyEntry = (sentence: Sentence, source: string): boolean =>
  isBibliographyEntry(sentence.text) || isNumberedReference(lineOf(source, sentence.span.start));

/** The kanji the sentence opens with, after an item's mark or number. A title in 【】 is a name already shown as one. */
const OPENING_RUN = /^[^\p{L}【]*(\p{Script=Han}+)/u;

/**
 * Whether the sentence is a table a converter flattened: its kanji runs are cells joined without their borders. A sentence that opens
 * with a run over the limit is left to the rule: the table's own title (・地域別製品区分別売上高(単位：百万円)…) is the writer's.
 */
export const isJoinedCells = (text: string, eras: readonly string[], limit: number): boolean =>
  (OPENING_RUN.exec(text)?.[1]?.length ?? 0) <= limit && isFlattenedTable(text, eras);
