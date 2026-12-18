// An index of defined terms: a sentence that says each term below is defined in the section beside it, then the terms with
// their sections ("Closing   2.01(b)   Parent   Preamble"). A reader who meets an indexed term knows where it is set. Pure.
import { escapeRegExp } from "../orthography.ts";

export type DefinitionIndexWords = { readonly markers: readonly string[]; readonly places: readonly string[] };

/** A column between the term and its section: a run of spaces, a tab, or a table's bar. */
const COLUMN = String.raw`(?:[ \t]{2,}|\t|[ \t]*\|[ \t]*)`;
/** A section number with a dot (2.01(b)), alone or after its word (Section 2.01). */
const SECTION = String.raw`(?:\p{Lu}\p{L}+[ \t]+)?\d+\.\d`;

const firstMarkerIn = (source: string, markers: readonly string[]): number | undefined => {
  const loosely = source.replace(/\s/gu, " ");
  const found = markers.map((marker) => loosely.indexOf(marker)).filter((at) => at !== -1);
  return found.length === 0 ? undefined : Math.min(...found);
};

/** Whether the document's index of defined terms, if it has one, lists the term with the section that defines it. */
export const indexedTermTest = (source: string, { markers, places }: DefinitionIndexWords): ((term: string) => boolean) => {
  const start = firstMarkerIn(source, markers);
  if (start === undefined) return () => false;
  const index = source.slice(start);
  const beside = [SECTION, ...places.map((place) => `${escapeRegExp(place)}(?!\\p{L})`)].join("|");
  return (term) => new RegExp(`(?<![\\p{L}\\p{N}])["“]?${escapeRegExp(term)}["”]?${COLUMN}(?:${beside})`, "u").test(index);
};
