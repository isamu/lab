// Runs of capitals that are names or notation, not words raised to a shout: a list of names set in capitals ("START, PAUSE,
// RESUME, STOP"), symbols with roman numerals (O III, Fe II), and a disclaimer the law asks to be conspicuous. Pure.
import type { Span } from "../plugin.ts";

/**
 * Every item between commas is one word or a phrase known to be a name: states, calls or statements named one after
 * another (START, PAUSE, RESUME, STOP).
 */
export const isNameList = (run: string, isName: (item: string) => boolean): boolean => {
  const items = run.split(", ");
  return items.length > 1 && items.every((item) => !item.includes(" ") || isName(item));
};

/** A roman numeral of two letters or more (III, IV); I alone is the pronoun. */
const ROMAN_NUMERAL = /^[IVX]{2,}$/u;

export const isSymbol = (word: string): boolean => word.length === 1 || ROMAN_NUMERAL.test(word);

const BLANK_LINES = /\n[ \t\r]*\n/gu;

/** The paragraphs that hold one of the disclaimer's phrases, across line breaks. */
export const disclaimerSpans = (source: string, phrases: readonly string[]): Span[] => {
  if (phrases.length === 0) return [];
  const breaks = [...source.matchAll(BLANK_LINES)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
  const starts = [0, ...breaks.map((gap) => gap.end)];
  return starts.flatMap((start, index) => {
    const end = breaks[index]?.start ?? source.length;
    const paragraph = source.slice(start, end).replace(/\s+/gu, " ");
    return phrases.some((phrase) => paragraph.includes(phrase)) ? [{ start, end }] : [];
  });
};
