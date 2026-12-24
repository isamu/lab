import type { Lexicon, StructurePatterns } from "../plugin.ts";
import { powerBetween } from "./exact-number.ts";
import { GAP, HYPHEN, isNounAfter, matchAt, wordsPattern } from "./number-pattern.ts";

/** A magnitude written after digits: the power of ten it multiplies by, and how much of the text it takes. */
export type Scale = { readonly power: number; readonly length: number; /** bn, not billion. */ readonly isLetter?: boolean };

export type ScaleReader = {
  /** 3 million, a 3-million deal, 2百万. beforeUnit: the unit that stands before the digits, if one does ($). */
  readonly at: (text: string, end: number, digits: string, beforeUnit: string | undefined) => Scale | undefined;
  /** The bn of 2bn, whatever stands beside it: a magnitude only if a currency turns up at the other end of the range. */
  readonly letterAt: (text: string, end: number) => Scale | undefined;
};

/** 百万: the longest run of number characters a language's own reader is asked for after the digits. */
const LONGEST_PLACE = 2;
/** 2 千円 may stand apart. Ten or a hundred behind a space is a number of its own: 「２ 十年間」 is item 2, ten years. */
const LEAST_POWER_APART = 3;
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
    return power === undefined || power === 0 || (gap > 0 && power < LEAST_POWER_APART) ? [] : [{ power, length: gap + length }];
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
  /** The dollars of 2bn dollars, the $ of $2bn. position is the side of the number it stands on, group the currency. */
  readonly currencies: Lexicon;
  /** Names of currencies the structure reader does not read (US dollars, 香港ドル). */
  readonly currencyWords: Lexicon;
  /** The in of 2bn in euros. */
  readonly currencyLeads: Lexicon;
};

/** A currency named after an amount: dollars, -dollar, in euros, (US dollars), but not dollar-denominated. Its name is the first group. */
export const currencyAfter = ({ currencies, currencyWords, currencyLeads }: ScaleWords): RegExp | undefined => {
  const names = [...currencies.filter((entry) => entry.position === "after"), ...currencyWords].map((entry) => entry.pattern);
  if (names.length === 0) return undefined;
  const lead = currencyLeads.length === 0 ? "" : `(?:(?:${wordsPattern(currencyLeads.map((entry) => entry.pattern))})[ \\t])?`;
  return new RegExp(`(?:${HYPHEN}|${GAP})[(（]?${lead}[(（]?(${wordsPattern(names)})(?!${HYPHEN}\\p{L})`, "uy");
};

export const scaleReader = (words: ScaleWords, structure: StructurePatterns | undefined, opensWord: OpensWord): ScaleReader => {
  const { magnitudes, letters } = words;
  const word =
    magnitudes.length === 0 ? undefined : new RegExp(`(?:[ \\t\\u3000]|${HYPHEN})?(${wordsPattern(magnitudes.map((entry) => entry.pattern))})`, "iuy");
  const currency = currencyAfter(words);
  const isCurrencyAt = (text: string, at: number): boolean => currency !== undefined && matchAt(currency, text, at) !== null;
  const letterAt = (text: string, end: number): Scale | undefined => {
    const found = matchAt(LETTERS, text, end);
    const letter = letters.find((entry) => entry.pattern === found?.[1]);
    if (found === null || letter === undefined) return undefined;
    const next = end + found[0].length;
    // One letter may be a size or a model. $2 bn is money whatever follows.
    const isLabel =
      letter.pattern.length === 1 &&
      /^\s/u.test(found[0]) &&
      (matchAt(COMPOUND, text, next) !== null || (isNounAfter(words.continuations, text, next) && !isCurrencyAt(text, next)));
    return isLabel ? undefined : { power: powerOf([letter], letter.pattern), length: found[0].length };
  };
  /** The bn of $2bn or 2bn dollars. With no currency beside it, a letter is a unit or a name. */
  const lettersAt = (text: string, end: number, beforeUnit: string | undefined): Scale | undefined => {
    const letter = letterAt(text, end);
    const isMoney = letter !== undefined && (beforeUnit !== undefined || isCurrencyAt(text, end + letter.length));
    return isMoney ? { ...letter, isLetter: true } : undefined;
  };
  return {
    letterAt,
    at: (text, end, digits, beforeUnit) => {
      const own = placedScale(structure, opensWord, text, end, digits) ?? lettersAt(text, end, beforeUnit);
      const found = own === undefined && word !== undefined ? matchAt(word, text, end) : null;
      if (found === null) return own;
      const [next, magnitude] = [end + found[0].length, found[1] ?? ""];
      const suffix = /^\s/u.test(found[0]) ? matchAt(ADJECTIVE, text, next)?.[1]?.toLowerCase() : undefined;
      const isAdjective = beforeUnit === undefined && suffix !== undefined && !words.scaleSuffixes.some((entry) => entry.pattern === suffix);
      return isAdjective || opensWord(next - magnitude.length, next) ? undefined : { power: powerOf(magnitudes, magnitude), length: found[0].length };
    },
  };
};
