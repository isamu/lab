// A compass point written short at the head of a line, before a place (NE Pacific Basin:, - SSW Lerwick): an everyday
// abbreviation of a direction, not an acronym to spell out. Inside a sentence (the SE Role, the SE team) the letters stay
// counted, as they may be an acronym. Pure: the points come from the language's lexicon compass-point.
import { escapeRegExp } from "../orthography.ts";

type Span = { readonly start: number; readonly end: number };

export const compassPointSpans = (source: string, points: readonly string[]): Span[] => {
  if (points.length === 0) return [];
  const pattern = new RegExp(
    String.raw`(?<=^[ \t]*(?:#{1,6}[ \t]+|[-*+][ \t]+|\d+[.)][ \t]+)?)(?:${points.map(escapeRegExp).join("|")})(?=[ \t]+\p{Lu}\p{Ll})`,
    "gmu",
  );
  return [...source.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
};
