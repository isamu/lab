import { GAP, matchAt, wordsPattern } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";
import { endOf, type Figure } from "./range-ends.ts";

/** Reads on where the unit of a number is only the start of a longer one: 2万人泊 counts nights, not people. */
export const compoundUnitReader = ({ words, reading: { text } }: NumberInput): ((figure: Figure) => Figure) => {
  if (words.compoundCounters.length === 0) return (figure) => figure;
  const names = new Map(words.compoundCounters.map((entry) => [entry.pattern, entry.group ?? entry.pattern]));
  const pattern = new RegExp(`${GAP}(${wordsPattern([...names.keys()])})(?!\\p{Script=Han}|${GAP}\\p{N})`, "uy");
  return (figure) => {
    if (figure.unit === undefined || figure.isUnitBefore) return figure;
    const [found = "", word = ""] = matchAt(pattern, text, endOf(figure)) ?? [];
    const unit = word.startsWith(figure.unit) ? names.get(word) : undefined;
    return unit === undefined ? figure : { ...figure, unit, shownEnd: endOf(figure) + found.length };
  };
};
