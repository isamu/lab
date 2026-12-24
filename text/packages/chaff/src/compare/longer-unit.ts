import type { Lexicon } from "../plugin.ts";
import { GAP, matchAt, wordsPattern } from "./number-pattern.ts";
import type { ReadingText } from "./reading-text.ts";

// 2万人泊 counts nights, and the structure reader takes the 人 for its unit. That is enough to compare two texts, where 人泊 is
// read as 人 in both, but not to say that a cell with 2万<br>人 states the same.

export type LongerUnitWords = {
  /** 人泊 and 人月, which start like 人. */
  readonly compoundCounters: Lexicon;
  /** The 以上 of 5人以上. */
  readonly unitSuffixes: Lexicon;
};
type LongerUnitInput = { readonly words: LongerUnitWords; readonly reading: Pick<ReadingText, "text"> };

/** 5人日本代表 is another word, and 1人年に2回 says how often. */
const NOT_ON = `(?!\\p{Script=Han}|${GAP}\\p{Script=Hiragana}?${GAP}\\p{N})`;

/** The longer unit that the unit of a number is only the start of. places: where the unit may start in the reading text. */
export const longerUnitReader = ({ words, reading: { text } }: LongerUnitInput): ((places: readonly number[], unit?: string) => string | undefined) => {
  const names = new Map(words.compoundCounters.map((entry) => [entry.pattern, entry.group]));
  if (names.size === 0) return () => undefined;
  const ends = [...words.unitSuffixes.map((entry) => entry.pattern), NOT_ON].join("|");
  const pattern = new RegExp(`${GAP}(${wordsPattern([...names.keys()])})(?=${ends})`, "uy");
  return (places, unit) => {
    if (unit === undefined) return undefined;
    const word = places.map((place) => matchAt(pattern, text, place)?.[1] ?? "").find((found) => found !== "" && found.startsWith(unit));
    return word === undefined ? undefined : names.get(word);
  };
};
