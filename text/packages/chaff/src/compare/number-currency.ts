import type { Lexicon } from "../plugin.ts";
import { compoundUnitReader } from "./compound-unit.ts";
import { GAP, matchAt, wordsPattern } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";
import type { RunInput } from "./number-run.ts";
import { currencyAfter } from "./number-scale.ts";
import { endOf, type Figure } from "./range-ends.ts";

// What the language's word lists say of what stands behind a number: a currency, or the rest of the number.

/** 5000 behind 2万 on the line before goes on the number; 5 may be a month. */
const LEAST_DIGITS_APART = 3;
/** A whole group of digits, as large numbers are counted by ten thousands. */
const DIGITS_BELOW_MAN = 4;

export const groupsOf = (currencies: Lexicon): ReadonlyMap<string, string | undefined> =>
  new Map(currencies.map((entry) => [entry.pattern.normalize("NFKC"), entry.group]));

/** 2万 and 5000円 over a wrapped line, or before what is counted, are one number. 「2万 5月」 and 「2万 2024年」 are two. */
export const goesOnReader = ({ words, reading, source, quantities, isTaken }: NumberInput): RunInput["goesOn"] => {
  const names = words.currencies.filter((entry) => entry.position === "after").map((entry) => entry.pattern);
  const currency = names.length === 0 ? undefined : new RegExp(`${GAP}(?:${wordsPattern(names)})`, "uy");
  const isMoney = (at: number): boolean => currency !== undefined && matchAt(currency, reading.text, at) !== null;
  return (gapAt, end) => {
    const digitsAt = reading.sourceOf(gapAt + 1);
    if (isTaken(digitsAt) && !quantities.has(digitsAt)) return false;
    const isWrapped = /[\r\n]/u.test(source.charAt(reading.sourceOf(gapAt)));
    const length = end - gapAt - 1;
    if (isMoney(end)) return isWrapped || length >= LEAST_DIGITS_APART;
    return isWrapped ? length >= LEAST_DIGITS_APART : length === DIGITS_BELOW_MAN && quantities.has(digitsAt);
  };
};

/** A number with its whole unit and its currency: that of its unit, or the one named right after a number whose unit was not read. */
export const currencyReader = (input: NumberInput): ((figure: Figure) => Figure) => {
  const { words, reading } = input;
  const withWholeUnit = compoundUnitReader(input);
  const groups = groupsOf([...words.currencies, ...words.currencyWords]);
  const named = currencyAfter(words);
  return (own) => {
    const figure = withWholeUnit(own);
    if (figure.unit !== undefined) return { ...figure, currency: groups.get(figure.unit) };
    const [found = "", name] = (named === undefined ? undefined : matchAt(named, reading.text, endOf(figure))) ?? [];
    const shownEnd = endOf(figure) + found.length;
    const isClosed = /[(（]/u.test(found) && /^[)）]/u.test(reading.text.charAt(shownEnd));
    return name === undefined ? figure : { ...figure, currency: groups.get(name.normalize("NFKC")), shownEnd: shownEnd + (isClosed ? 1 : 0) };
  };
};

/** 1万2、3千円: a figure behind the mark that says about how many. */
export const nextFigureOf = (approximateMarks: Lexicon): RegExp | undefined =>
  approximateMarks.length === 0 ? undefined : new RegExp(`(?:${wordsPattern(approximateMarks.map((entry) => entry.pattern))})${GAP}[0-9０-９]`, "uy");
