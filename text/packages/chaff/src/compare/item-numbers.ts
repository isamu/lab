import type { Lexicon } from "../plugin.ts";
import { exactly } from "./exact-number.ts";
import { wordsPattern } from "./number-pattern.ts";

type Item = { readonly start: number; readonly value: number; readonly isPair: boolean };

/**
 * Where a number in digits numbers an item: the 2 of 「2、3万世帯が停電」 on the line or in the cell behind 「1、概要」. Two
 * lines that both say about how many (2、3分 and 3、4分) number nothing.
 */
export const itemNumbers = (source: string, marks: Lexicon): ReadonlySet<number> => {
  if (marks.length === 0) return new Set();
  const opening = new RegExp(
    `(?<=^|[\\n|])([ \\t\\u3000>*_-]*)([0-9０-９]{1,3})(?:${wordsPattern(marks.map((entry) => entry.pattern))})\\s*([0-9０-９]*)`,
    "gu",
  );
  const items = [...source.matchAll(opening)].map((match): Item => {
    const value = Number(exactly(match[2] ?? ""));
    return { start: match.index + (match[1] ?? "").length, value, isPair: Number(exactly(match[3] || "0")) === value + 1 };
  });
  const certain = new Set(items.filter((item) => !item.isPair).map((item) => item.value));
  return new Set(items.filter(({ value }) => certain.has(value - 1) || certain.has(value + 1)).map((item) => item.start));
};
