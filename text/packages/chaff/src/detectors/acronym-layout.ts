// Acronyms a document explains by its layout, which no sentence holds: a row of a list of abbreviations set in columns
// ("HC      Harbour Clerk") and an indented entry that opens with a name and its letters ("Harbour Clerk (HC): …"). Pure.
import { abbreviates, namesAcronym } from "./acronym-expansion.ts";

const ROW = /^[ \t]*(?<acronym>[A-Z][A-Z&-]*[A-Z])(?:[ \t]{2,}|\t)(?<name>\p{L}[^\n]{2,80})$/u;
const ENTRY = /^[ \t]*(?<name>\p{Lu}[\p{L} '’-]{2,80}) \((?<acronym>[A-Z][A-Z&-]*[A-Z])\):/u;

const rowAcronym = (line: string): string[] => {
  const row = ROW.exec(line)?.groups;
  if (row !== undefined && namesAcronym((row["name"] ?? "").trim(), row["acronym"] ?? "")) return [row["acronym"] ?? ""];
  const entry = ENTRY.exec(line)?.groups;
  return entry !== undefined && abbreviates(entry["name"] ?? "", entry["acronym"] ?? "") ? [entry["acronym"] ?? ""] : [];
};

/** Every acronym the document explains by its layout. */
export const layoutAcronyms = (source: string): ReadonlySet<string> => new Set(source.split(/\r?\n/u).flatMap(rowAcronym));
