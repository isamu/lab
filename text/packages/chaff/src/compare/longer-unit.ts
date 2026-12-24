import type { Lexicon } from "../plugin.ts";
import { GAP, matchAt, wordsPattern } from "./number-pattern.ts";
import type { ReadingText } from "./reading-text.ts";

// 2万人泊 counts nights, and the structure reader takes the 人 for its unit. That is enough to compare two texts, where 人泊 is
// read as 人 in both, but not to say that a cell with 2万<br>人 states the same.

export type LongerUnitWords = {
  /** 人泊 and 人月, which start like 人. group: the unit; none for other words that do (人日本). */
  readonly compoundCounters: Lexicon;
};
type LongerUnitInput = { readonly words: LongerUnitWords; readonly reading: Pick<ReadingText, "text"> };
/** end: where the longer unit ends in the reading text. */
export type LongerUnit = { readonly name: string; readonly end: number };

/** 1人年に2回 says how often. */
const NO_NUMBER = `(?!${GAP}\\p{Script=Hiragana}?${GAP}\\p{N})`;

/** The longer unit that the unit of a number is only the start of. places: where the unit may start in the reading text. */
export const longerUnitReader = ({ words, reading: { text } }: LongerUnitInput): ((places: readonly number[], unit?: string) => LongerUnit | undefined) => {
  const names = new Map(words.compoundCounters.map((entry) => [entry.pattern, entry.group]));
  if (names.size === 0) return () => undefined;
  const pattern = new RegExp(`${GAP}(${wordsPattern([...names.keys()])})${NO_NUMBER}`, "uy");
  return (places, unit = "") => {
    if (unit === "") return undefined;
    return places.flatMap((place): LongerUnit[] => {
      const [found = "", word = ""] = (place < 0 ? null : matchAt(pattern, text, place)) ?? [];
      const name = word.startsWith(unit) ? names.get(word) : undefined;
      return name === undefined ? [] : [{ name, end: place + found.length }];
    })[0];
  };
};
