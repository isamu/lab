// The Japanese words of a cited work (a reference list's titles, its publishers' names) are spelled as the cited side wrote
// them. They do not vote on how the writer spells a word; a cited word is still compared with every word. Pure.
import type { Span } from "../plugin.ts";
import { isWithinAny } from "../quoted-span.ts";
import { oddSpellings, type KeyedWord, type OddSpelling } from "../spelling-variants.ts";
import type { IsOpen } from "./orthographic-variant-open.ts";

/** Where a place is open and outside its cited works. */
export const outsideCited =
  (isOpen: IsOpen, cited: readonly Span[]): IsOpen =>
  (start, end) =>
    isOpen(start, end) && !isWithinAny(cited, { start, end });

/**
 * The odd spellings: the writer's own words odd among the writer's own words (own), and the cited words odd among every word
 * (all). A spelling the document uses only in cited titles (a reference list's 及び) does not make the writer's one way (および) odd.
 */
export const oddOwnAndCited = <T extends KeyedWord & { readonly offset: number }>(own: readonly T[], all: readonly T[], limit: number): OddSpelling<T>[] => {
  const ownOffsets = new Set(own.map((word) => word.offset));
  return [...oddSpellings(own, limit), ...oddSpellings(all, limit).filter((entry) => !ownOffsets.has(entry.word.offset))];
};
