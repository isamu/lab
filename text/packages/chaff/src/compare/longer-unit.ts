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

/** The longer unit that the unit of a number is only the start of. places: where the unit may start in the reading text. */
export const longerUnitReader = ({ words, reading: { text } }: LongerUnitInput): ((places: readonly number[], unit?: string) => string | undefined) => {
  const names = new Map(words.compoundCounters.map((entry) => [entry.pattern, entry.group]));
  if (names.size === 0) return () => undefined;
  const pattern = new RegExp(`${GAP}(${wordsPattern([...names.keys()])})`, "uy");
  return (places, unit = "") => {
    if (unit === "") return undefined;
    const words = places.flatMap((place) => (place < 0 ? null : matchAt(pattern, text, place))?.[1] ?? []);
    return words.flatMap((word) => (word.startsWith(unit) ? (names.get(word) ?? []) : []))[0];
  };
};
