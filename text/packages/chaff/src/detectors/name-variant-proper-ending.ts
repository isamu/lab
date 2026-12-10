import { properEndingSlipsIn } from "../name-proper-ending.ts";
import { isKnownWord, type Speller } from "../spelling.ts";
import type { ProseDocument } from "../plugin.ts";
import type { Found } from "./name-variant-two-things.ts";

/**
 * A name of capitalised words with a coined word, written once with one word's ending changed. Needs the dictionary to
 * tell a coined word; the words a place's name ends in are the lexicon place-word. A company's name is left to the company
 * forms (companies), which also compare the form word.
 */
export const properEndingFindingsOf = (
  doc: ProseDocument,
  text: string,
  speller: Speller | undefined,
  companies: readonly { readonly offset: number; readonly surface: string }[],
  ordinary: ReadonlySet<string>,
): Found[] => {
  if (speller === undefined) return [];
  const places = new Set((doc.lexicons["place-word"] ?? []).map((entry) => entry.pattern));
  return properEndingSlipsIn(text, { isCoined: (word) => !isKnownWord(word, speller), places, ordinary })
    .filter(({ offset, surface }) => !companies.some((company) => company.offset < offset + surface.length && offset < company.offset + company.surface.length))
    .map(({ offset, surface, usual }) => ({ offset, name: surface, usual, kind: "ending" }));
};
