import { placeUnitSwapsIn } from "../place-unit-swap.ts";
import type { ProseDocument } from "../plugin.ts";
import type { Found } from "./name-variant-two-things.ts";

/** A place's name written once with its unit word (市, 地区) swapped for another of its kind (町, 地域), from the lexicon place-unit-word. */
export const placeUnitFindingsOf = (doc: ProseDocument, text: string): Found[] => {
  const units = (doc.lexicons["place-unit-word"] ?? []).flatMap((entry) => (entry.group === undefined ? [] : [{ pattern: entry.pattern, group: entry.group }]));
  return placeUnitSwapsIn(text, units).map(({ offset, surface, usual }) => ({ offset, name: surface, usual, kind: "place-unit" }));
};
