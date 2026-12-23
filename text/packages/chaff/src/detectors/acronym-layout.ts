// Acronyms a document explains by its layout, which no sentence holds: a row of a list of abbreviations set in columns
// ("HC      Harbour Clerk"), an indented entry that opens with a name and its letters ("Harbour Clerk (HC): …"), an entry
// that opens with the letters and explains them under a hanging indent ("HC:  1 bit" over a deeper "Harbour clerk."), and a
// row of a table of variables ("| BRT.DPT | berth depth |"). Pure.
import { abbreviates, namesAcronym } from "./acronym-expansion.ts";

const ROW = /^[ \t]*(?<acronym>[A-Z][A-Z&-]*[A-Z])(?:[ \t]{2,}|\t)(?<name>\p{L}[^\n]{2,80})$/u;
const ENTRY = /^[ \t]*(?<name>\p{Lu}[\p{L} '’-]{2,80}) \((?<acronym>[A-Z][A-Z&-]*[A-Z])\):/u;

/** The letters and a colon or a dash at the head of a line (QRW:  1 bit, QX-WAIT-2 -  waits for …). */
const HANGING_HEAD = /^(?<indent>[ \t]*)(?<acronym>[A-Z][A-Z&]*(?:-[A-Z]+)*[A-Z](?:-\d+)?)(?::|[ \t]+[-–—])(?:[ \t]|$)/u;

const indentOf = (line: string): number => (/^[ \t]*/u.exec(line)?.[0] ?? "").length;

// A loop that stops at the first line with words: slicing the rest of a long document for every head would be quadratic.
const nextWordLine = (lines: readonly string[], from: number): string | undefined => {
  for (let index = from; index < lines.length; index += 1) if ((lines[index] ?? "").trim() !== "") return lines[index];
  return undefined;
};

/** The letters at the head of the line, when the next line with words stands deeper: the entry's explanation hangs below them. */
const hangingAcronym = (lines: readonly string[], index: number): string[] => {
  const head = HANGING_HEAD.exec(lines[index] ?? "")?.groups;
  if (head === undefined) return [];
  const next = nextWordLine(lines, index + 1);
  return next !== undefined && indentOf(next) > (head["indent"] ?? "").length ? [head["acronym"] ?? ""] : [];
};

const rowAcronym = (line: string): string[] => {
  const row = ROW.exec(line)?.groups;
  if (row !== undefined && namesAcronym((row["name"] ?? "").trim(), row["acronym"] ?? "")) return [row["acronym"] ?? ""];
  const entry = ENTRY.exec(line)?.groups;
  return entry !== undefined && abbreviates(entry["name"] ?? "", entry["acronym"] ?? "") ? [entry["acronym"] ?? ""] : [];
};

/** A table row whose first cell is a name of capitals joined by dots or underscores, with the text of the next cell. */
const VARIABLE_ROW = /^[ \t]*\|[ \t]*`?(?<name>[A-Z]{2,8}(?:[._][A-Z]{2,8}){1,4})`?[ \t]*\|(?<text>[^|]*)\|/u;
const WORD = /\p{L}+/gu;

/** The word begins with the part's first letter, holds the rest in order, and is longer (WND and window). */
const isClippedFrom = (part: string, word: string): boolean => word.length > part.length && abbreviates(word, part);

/** The parts of a variable's name, when the next cell writes out a word for each, in the same order. */
const variableParts = (line: string): string[] => {
  const row = VARIABLE_ROW.exec(line)?.groups;
  if (row === undefined) return [];
  const parts = (row["name"] ?? "").split(/[._]/u);
  const words = (row["text"] ?? "").match(WORD) ?? [];
  const matched = words.reduce((count, word) => (count < parts.length && isClippedFrom(parts[count] ?? "", word) ? count + 1 : count), 0);
  return matched === parts.length ? parts : [];
};

/** Every acronym the document explains by its layout. */
export const layoutAcronyms = (source: string): ReadonlySet<string> => {
  const lines = source.split(/\r?\n/u);
  return new Set(lines.flatMap((line, index) => [...rowAcronym(line), ...variableParts(line), ...hangingAcronym(lines, index)]));
};
