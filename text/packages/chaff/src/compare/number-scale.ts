import type { Lexicon, StructurePatterns } from "../plugin.ts";
import { powerBetween } from "./exact-number.ts";
import { GAP, LATIN_LETTER, matchAt, wordsPattern } from "./number-pattern.ts";

/** A magnitude written after digits: the power of ten it multiplies by, and how much of the text it takes. */
export type Scale = { readonly power: number; readonly length: number };

export type ScaleReader = {
  /** 3 million, a 3-million deal, 2百万. beforeUnit: the unit that stands before the digits, if one does ($). */
  readonly at: (text: string, end: number, digits: string, beforeUnit: string | undefined) => Scale | undefined;
};

/** 百万: the longest run of number characters a language's own reader is asked for after the digits. */
const LONGEST_PLACE = 2;
const NUMBER_CHARACTERS = /^\p{Lo}+$/u;
const HAN = /\p{Script=Han}/u;
/** 「会場2 千葉駅」: after a space, a number character with another word's character behind it opens that word. 「3 万円」 is read by the structure reader. */
const opensWord = (text: string, start: number, end: number): boolean =>
  /\s/u.test(text.charAt(start)) && HAN.test(text.charAt(end - 1)) && HAN.test(text.charAt(end));
/** "2 Million Dollar Baby": a capitalised word before two more is a title's, not a number's. */
const TITLE = / ?\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+ \p{Lu}/uy;
/** The m of $2m and $2 m, not the T of $20 T-shirts. */
const LETTERS = /(?: (?=[A-Za-z]+(?!-[A-Za-z])(?:[^A-Za-z]|$)))?([A-Za-z]{1,3})(?![A-Za-z0-9&])/uy;
const SPACE = new RegExp(GAP, "uy");

const powerOf = (entries: Lexicon, word: string): number =>
  powerBetween(entries.find((entry) => entry.pattern.toLowerCase() === word.toLowerCase())?.weight ?? 1, 1) ?? 0;

/** What the language's own number reader makes of the characters after the digits. */
const placedScale = (structure: StructurePatterns | undefined, text: string, end: number, digits: string): Scale | undefined => {
  const gap = matchAt(SPACE, text, end)?.[0].length ?? 0;
  const plain = Number(digits.normalize("NFKC").replace(/,/gu, ""));
  const lengths = Array.from({ length: LONGEST_PLACE }, (_, index) => LONGEST_PLACE - index);
  return lengths.flatMap((length): Scale[] => {
    const next = end + gap + length;
    const place = text.slice(end + gap, next);
    if (!NUMBER_CHARACTERS.test(place) || opensWord(text, end, next)) return [];
    const value = structure?.number?.(`${digits.normalize("NFKC")}${place}`);
    const power = value === undefined ? undefined : powerBetween(value, plain);
    return power === undefined || power === 0 ? [] : [{ power, length: gap + length }];
  })[0];
};

export const scaleReader = (magnitudes: Lexicon, letters: Lexicon, structure: StructurePatterns | undefined): ScaleReader => {
  const word = magnitudes.length === 0 ? undefined : new RegExp(`[ \\t\\u3000-]?(${wordsPattern(magnitudes.map((entry) => entry.pattern))})`, "iuy");
  const letterAt = (text: string, end: number): Scale | undefined => {
    const found = matchAt(LETTERS, text, end);
    const letter = letters.find((entry) => entry.pattern === found?.[1]);
    return found === null || letter === undefined ? undefined : { power: powerOf([letter], letter.pattern), length: found[0].length };
  };
  return {
    at: (text, end, digits, beforeUnit) => {
      const own = placedScale(structure, text, end, digits) ?? (beforeUnit === undefined ? undefined : letterAt(text, end));
      const found = own === undefined && word !== undefined ? matchAt(word, text, end) : null;
      if (found === null || opensWord(text, end, end + found[0].length)) return own;
      const isTitle = beforeUnit === undefined && LATIN_LETTER.test(found[1] ?? "") && matchAt(TITLE, text, end) !== null;
      return isTitle ? undefined : { power: powerOf(magnitudes, found[1] ?? ""), length: found[0].length };
    },
  };
};
