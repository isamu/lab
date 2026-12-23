// A quantity whose limit is written on both sides, in a language that puts no space between words (最低2名以上). Pure: read
// from the text, with the words of each side and the units that count from the language's doubled-bound lexicon.
import type { Lexicon } from "../plugin.ts";
import { escapeRegExp } from "../orthography.ts";
import type { DoubledBound } from "./doubled-bound.ts";

const DIRECTIONS = ["at-most", "at-least"] as const;
const NUMBER = String.raw`(?:[\d０-９][\d０-９,，.．]*[万億]?|[一二三四五六七八九十百千万]+)`;
const GAP = String.raw`[ \u00A0\u3000]?`;
/** A word joined on in front makes the lead the end of a compound that names a thing (国内最大, 過去最低). */
const NOT_IN_COMPOUND = String.raw`(?<![\p{Script=Han}\p{Script=Katakana}ーA-Za-z\d])`;

const patternsIn = (lexicon: Lexicon, group: string): string[] => lexicon.filter((entry) => entry.group === group).map((entry) => entry.pattern);

const oneOf = (words: readonly string[]): string =>
  `(?:${words
    .toSorted((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join("|")})`;

/** The lexicon lists its units only for a language read this way; one with spaces reads a unit by its part of speech. */
export const readsUnspaced = (lexicon: Lexicon): boolean => lexicon.some((entry) => entry.group === "unit");

const patternOf = (lexicon: Lexicon, direction: string): RegExp => {
  const [leads, units, tails, others] = [direction, "unit", `${direction}-tail`, "not-tail"].map((group) => oneOf(patternsIn(lexicon, group)));
  // A second number after the tail makes it the start of a range (最低2名以上10名以下).
  return new RegExp(`${NOT_IN_COMPOUND}${leads}${GAP}${NUMBER}${GAP}${units}(?!${others})${tails}(?!${GAP}${NUMBER})`, "gu");
};

export const unspacedBoundsIn = (text: string, start: number, lexicon: Lexicon): DoubledBound[] =>
  DIRECTIONS.flatMap((direction) => [...text.matchAll(patternOf(lexicon, direction))])
    .map((match) => ({ offset: start + match.index, matched: match[0] }))
    .toSorted((a, b) => a.offset - b.offset);
