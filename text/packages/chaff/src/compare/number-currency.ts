import type { Lexicon } from "../plugin.ts";
import { GAP, matchAt, wordsPattern } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";
import type { RunInput } from "./number-run.ts";
import { currencyAfter } from "./number-scale.ts";
import { endOf, type Figure } from "./range-ends.ts";

// What the language's word lists say of what stands behind a number: a currency, or the rest of the number.

/** 5000 behind 2万 on the line before goes on the number; 5 may be a month. */
const LEAST_DIGITS_APART = 3;

export const groupsOf = (currencies: Lexicon): ReadonlyMap<string, string | undefined> =>
  new Map(currencies.map((entry) => [entry.pattern.normalize("NFKC"), entry.group]));

/** 2万 and 5000円 over a wrapped line, or before a currency, are one number. 「2万 2024年」 is two. */
export const goesOnReader = ({ words, reading, source }: NumberInput): RunInput["goesOn"] => {
  const names = words.currencies.filter((entry) => entry.position === "after").map((entry) => entry.pattern);
  const currency = names.length === 0 ? undefined : new RegExp(`${GAP}(?:${wordsPattern(names)})`, "uy");
  const isMoney = (at: number): boolean => currency !== undefined && matchAt(currency, reading.text, at) !== null;
  return (gapAt, end) => end - gapAt > LEAST_DIGITS_APART && (isMoney(end) || /[\r\n]/u.test(source.charAt(reading.sourceOf(gapAt))));
};

/** The currency of a number: that of its unit, or the one named right after a number whose unit was not read. */
export const currencyReader = ({ words, reading }: NumberInput): ((figure: Figure) => Figure) => {
  const groups = groupsOf([...words.currencies, ...words.currencyWords]);
  const named = currencyAfter(words);
  return (figure) => {
    if (figure.unit !== undefined) return { ...figure, currency: groups.get(figure.unit) };
    const [found = "", name] = (named === undefined ? undefined : matchAt(named, reading.text, endOf(figure))) ?? [];
    return name === undefined ? figure : { ...figure, currency: groups.get(name.normalize("NFKC")), shownEnd: endOf(figure) + found.length };
  };
};

/** 1万2、3千円: a figure behind the mark that says about how many. */
export const nextFigureOf = (approximateMarks: Lexicon): RegExp | undefined =>
  approximateMarks.length === 0 ? undefined : new RegExp(`(?:${wordsPattern(approximateMarks.map((entry) => entry.pattern))})${GAP}[0-9０-９]`, "uy");
