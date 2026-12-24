import type { Lexicon, StructurePatterns } from "../plugin.ts";
import { powerBetween } from "./exact-number.ts";
import { GAP, HYPHEN, isNounAfter, matchAt, wordsPattern } from "./number-pattern.ts";

/** A magnitude written after digits: the power of ten it multiplies by, and how much of the text it takes. */
export type Scale = { readonly power: number; readonly length: number };

export type ScaleReader = {
  /** 3 million, a 3-million deal, 2百万. beforeUnit: the unit that stands before the digits, if one does ($). */
  readonly at: (text: string, end: number, digits: string, beforeUnit: string | undefined) => Scale | undefined;
};

/** 百万: the longest run of number characters a language's own reader is asked for after the digits. */
const LONGEST_PLACE = 2;
const NUMBER_CHARACTERS = /^\p{Lo}+$/u;
/** The m of $2m, or of $2 m where no noun follows: "$20 M size shirts" and "$20 T-shirts" name something else. */
const LETTERS = /[ \t\u3000]?([A-Za-z]{1,3})(?![A-Za-z0-9&])/uy;
const COMPOUND = new RegExp(`${HYPHEN}[\\p{L}\\p{N}]`, "uy");
/** The rest of "2 million-dollar homes", which are two; "2 million-plus users" are millions. */
const ADJECTIVE = new RegExp(`${HYPHEN}([A-Za-z]+)`, "uy");
const SPACE = new RegExp(GAP, "uy");

/** Whether a word starts where a magnitude would and goes on past its end: the 千葉 of 「会場2 千葉駅」. */
export type OpensWord = (start: number, end: number) => boolean;

const powerOf = (entries: Lexicon, word: string): number =>
  powerBetween(entries.find((entry) => entry.pattern.toLowerCase() === word.toLowerCase())?.weight ?? 1, 1) ?? 0;

/** What the language's own number reader makes of the characters after the digits. */
const placedScale = (structure: StructurePatterns | undefined, opensWord: OpensWord, text: string, end: number, digits: string): Scale | undefined => {
  const gap = matchAt(SPACE, text, end)?.[0].length ?? 0;
  const plain = Number(digits.normalize("NFKC").replace(/,/gu, ""));
  const lengths = Array.from({ length: LONGEST_PLACE }, (_, index) => LONGEST_PLACE - index);
  return lengths.flatMap((length): Scale[] => {
    const next = end + gap + length;
    const place = text.slice(end + gap, next);
    if (!NUMBER_CHARACTERS.test(place) || opensWord(end + gap, next)) return [];
    const value = structure?.number?.(`${digits.normalize("NFKC")}${place}`);
    const power = value === undefined ? undefined : powerBetween(value, plain);
    return power === undefined || power === 0 ? [] : [{ power, length: gap + length }];
  })[0];
};

export type ScaleWords = {
  /** million, 兆: weight is what the word multiplies by. */
  readonly magnitudes: Lexicon;
  /** The M of $2M. */
  readonly letters: Lexicon;
  /** The plus of 2 million-plus: a compound that still counts millions. */
  readonly scaleSuffixes: Lexicon;
  /** Words an amount runs on into: $2 M in funding, $2 to 3 million per year. */
  readonly continuations: Lexicon;
};

export const scaleReader = (words: ScaleWords, structure: StructurePatterns | undefined, opensWord: OpensWord): ScaleReader => {
  const { magnitudes, letters } = words;
  const word =
    magnitudes.length === 0 ? undefined : new RegExp(`(?:[ \\t\\u3000]|${HYPHEN})?(${wordsPattern(magnitudes.map((entry) => entry.pattern))})`, "iuy");
  const letterAt = (text: string, end: number): Scale | undefined => {
    const found = matchAt(LETTERS, text, end);
    const letter = letters.find((entry) => entry.pattern === found?.[1]);
    if (found === null || letter === undefined) return undefined;
    const next = end + found[0].length;
    // One letter may be a size or a model. $2 bn is money whatever follows.
    const isLabel =
      letter.pattern.length === 1 && /^\s/u.test(found[0]) && (matchAt(COMPOUND, text, next) !== null || isNounAfter(words.continuations, text, next));
    return isLabel ? undefined : { power: powerOf([letter], letter.pattern), length: found[0].length };
  };
  return {
    at: (text, end, digits, beforeUnit) => {
      const own = placedScale(structure, opensWord, text, end, digits) ?? (beforeUnit === undefined ? undefined : letterAt(text, end));
      const found = own === undefined && word !== undefined ? matchAt(word, text, end) : null;
      if (found === null) return own;
      const [next, magnitude] = [end + found[0].length, found[1] ?? ""];
      const suffix = /^\s/u.test(found[0]) ? matchAt(ADJECTIVE, text, next)?.[1]?.toLowerCase() : undefined;
      const isAdjective = beforeUnit === undefined && suffix !== undefined && !words.scaleSuffixes.some((entry) => entry.pattern === suffix);
      return isAdjective || opensWord(next - magnitude.length, next) ? undefined : { power: powerOf(magnitudes, magnitude), length: found[0].length };
    },
  };
};
