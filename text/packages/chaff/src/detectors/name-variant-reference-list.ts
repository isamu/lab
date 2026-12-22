// A reference list names each work's own authors: two surnames a letter apart there (Tsang and Tseng, Freedman and
// Friedman) are two people, not one name written two ways. A name is read as an author by its initials beside it
// ("A. Freedman", "Freedman, A."); a journal's misspelt name (Occupatiional) has none and is still reported. A list of works
// ("- Gale Warning (1977) by Anna Barlow") likewise names each entry's own title and maker, and a list of names with years
// ("Edna 1954, Hazel 1954") each entry's own name. Pure.
import type { ProseDocument, Span } from "../plugin.ts";
import { referenceListSpans } from "../reference-lists.ts";

/** The kinds that tell two Latin names apart by a letter or by a surname's letters. */
const ANOTHER_PERSON_KINDS: ReadonlySet<string> = new Set(["near", "surname"]);

/** Initials just before a surname, each with its space: "A. ", "P. B. ", "J.-P. "; not "U.S. ". */
const INITIALS_BEFORE = /(?:^|[\s(,;])(?:\p{Lu}\.(?:-\p{Lu}\.)?[ \u00a0]){1,3}$/u;
/** Initials just after a surname: "Freedman, A." */
const INITIALS_AFTER = /^,[ \u00a0]\p{Lu}\./u;

const REACH = 24;

/** Whether the name at offset has initials on one side, as an author's name in a reference entry does. */
export const isAuthorName = (source: string, offset: number, length: number): boolean =>
  INITIALS_BEFORE.test(source.slice(Math.max(0, offset - REACH), offset)) || INITIALS_AFTER.test(source.slice(offset + length, offset + length + REACH));

type Reported = { readonly offset: number; readonly name: string; readonly kind: string };

/** Whether a reported name is another author's name in a reference list rather than a slip. */
export const isAnotherAuthor = (source: string, found: Reported, referenceLists: readonly Span[]): boolean =>
  ANOTHER_PERSON_KINDS.has(found.kind) &&
  referenceLists.some((list) => list.start <= found.offset && found.offset < list.end) &&
  isAuthorName(source, found.offset, found.name.length);

const LINE = /^[^\n]*/gmu;
/** A list item: "- ", "* ", "+ ". */
const LIST_ITEM = /^[ \t]*[-*+][ \t]+\S/u;
/** A work's year in brackets and its maker: "(1977) by Anna", "(1962) directed by Peter". */
const YEAR_AND_MAKER = /\(\d{4}\)[ \t]+(?:\p{Ll}+[ \t]+)?[Bb]y[ \t]+\p{Lu}/u;

/** Fewer such items than this are a sentence that happens to hold a year, not a list of works. */
const MIN_WORK_ENTRIES = 3;

/** The lines of the document's list of works ("- Gale Warning (1977) by Anna P. Barlow."), when it has one. */
export const workEntrySpans = (source: string): Span[] => {
  const entries = [...source.matchAll(LINE)]
    .filter((line) => LIST_ITEM.test(line[0]) && YEAR_AND_MAKER.test(line[0]))
    .map((line) => ({ start: line.index ?? 0, end: (line.index ?? 0) + line[0].length }));
  return entries.length < MIN_WORK_ENTRIES ? [] : entries;
};

/** One name with its year: "Marlow 1962". */
const NAMED_YEAR = /^\p{Lu}\p{Ll}+[ \t]\d{4}$/u;
const ITEM_MARK = /^[-*+][ \t]+/u;

/** A line of names each with its year: "Marlow 1962", "Edna 1954, Hazel 1954" (a list item's mark allowed). */
const isNamedYears = (line: string): boolean =>
  line
    .trim()
    .replace(ITEM_MARK, "")
    .split(",")
    .every((piece) => NAMED_YEAR.test(piece.trim()));

/** The lines of the document's list of names with years (retired names, past holders), when it has enough of them. */
export const namedYearEntrySpans = (source: string): Span[] => {
  const entries = [...source.matchAll(LINE)]
    .filter((line) => isNamedYears(line[0]))
    .map((line) => ({ start: line.index ?? 0, end: (line.index ?? 0) + line[0].length }));
  return entries.length < MIN_WORK_ENTRIES ? [] : entries;
};

const isInAny = (spans: readonly Span[], offset: number): boolean => spans.some((span) => span.start <= offset && offset < span.end);

/**
 * A filter keeping every reported name but another author's in the document's reference lists, a title or a maker in its
 * list of works, and a name in its list of names with years: each entry names its own work and person.
 */
export const notAnotherAuthorIn = (doc: ProseDocument): ((found: Reported) => boolean) => {
  const headings = (doc.lexicons["reference-list-heading"] ?? []).map((entry) => entry.pattern);
  const referenceLists = referenceListSpans(doc.source, headings);
  const workEntries = [...workEntrySpans(doc.source), ...namedYearEntrySpans(doc.source)];
  return (found) => !isAnotherAuthor(doc.source, found, referenceLists) && !(ANOTHER_PERSON_KINDS.has(found.kind) && isInAny(workEntries, found.offset));
};
