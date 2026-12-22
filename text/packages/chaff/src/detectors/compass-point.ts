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

const NAME_WORD = String.raw`\p{Lu}\p{Ll}[\p{L}'’-]{0,30}\.?`;
const WORD_GAP = String.raw`[ \t]+`;

/**
 * The point that ends a street in an address, with the city right after it and no comma between (12 Harbour Drive NW Lerwick,
 * Ohio 44799): a house number and the street before it, then the city, the state by its name or its code, and the postal code.
 */
export const streetDirectionSpans = (source: string, points: readonly string[], states: readonly string[]): Span[] => {
  if (points.length === 0 || states.length === 0) return [];
  const anyOf = (words: readonly string[]): string => words.map(escapeRegExp).join("|");
  const street = String.raw`(?<![\p{L}\p{N}])\d{1,6}[A-Z]?(?:${WORD_GAP}${NAME_WORD}){1,4}${WORD_GAP}`;
  const city = String.raw`[ \t]*[,\s][ \t]*${NAME_WORD}(?:${WORD_GAP}${NAME_WORD}){0,2}`;
  const state = String.raw`,${WORD_GAP}(?:${anyOf(states)}|${NAME_WORD}(?:${WORD_GAP}${NAME_WORD}){0,2})`;
  const pattern = new RegExp(String.raw`(?<=${street})(?:${anyOf(points)})(?=${city}${state}${WORD_GAP}\d{5}(?:-\d{4})?(?!\d))`, "gu");
  return [...source.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
};

/** A word of a street's name: a capitalised word, one capital (I Street) or an ordinal (5th). */
const STREET_WORD = String.raw`(?:\p{Lu}[\p{L}'’.-]*|\d{1,3}(?:st|nd|rd|th))`;

/**
 * The point that ends a street after its house number, closing the line or followed by a comma (12 Harbour Street NW, Suite 4):
 * the address goes on with a suite or on the next line, where streetDirectionSpans finds no city right after.
 */
export const streetEndDirectionSpans = (source: string, points: readonly string[]): Span[] => {
  if (points.length === 0) return [];
  const street = String.raw`(?<![\p{L}\p{N}])\d{1,6}[A-Z]?(?:[ \t]+${STREET_WORD}){1,4}[ \t]+`;
  const pattern = new RegExp(String.raw`(?<=${street})(?:${points.map(escapeRegExp).join("|")})(?=[ \t]*(?:,|$))`, "gmu");
  return [...source.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
};
