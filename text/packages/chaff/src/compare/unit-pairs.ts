import type { Atom } from "./atom.ts";
import { byHeading, SAID_PAIRINGS, type Pairing } from "./unit-break.ts";

// Which number with a unit may be a number whose unit was not read, in another form.

const isUnitless = (atom: Atom): boolean => atom.unitless === true;
/** A currency named after a number is said, although it was not read as the unit. */
const saysUnit = (atom: Atom): boolean => !isUnitless(atom) || atom.currency !== undefined;

const keyOf = (parts: readonly unknown[]): string => parts.map(String).join("\u0000");
const currencyKey = (atom: Atom, unitless: boolean): string => keyOf([atom.value, atom.currency, unitless]);
const writtenKey = (atom: Atom, unit: boolean): string => keyOf([atom.value, atom.bareValue, unit]);
const wordKey = (atom: Atom, unitless: boolean, together: boolean): string => {
  const word = isUnitless(atom) ? (atom.nextWord ?? "") : atom.key.slice((atom.value ?? "").length + 1);
  return keyOf([atom.value, word.normalize("NFKC").toLowerCase(), unitless, together]);
};

/** 2 billion dollars and 2 billion US dollars: one currency, read as a unit on one side only. */
const byCurrency: Pairing = {
  own: (atom) => (atom.currency === undefined ? undefined : currencyKey(atom, isUnitless(atom))),
  others: (atom) => (atom.currency === undefined ? [] : [currencyKey(atom, !isUnitless(atom))]),
};

const isWhole = (atom: Atom): boolean => atom.isPutTogether !== true;

/**
 * A number one side wrote with a unit the language package read (30 ＧＢ) and the other wrote so the unit was not read
 * (30GB) is one number in another form. Both must be written with the same magnitude too: a unitless 2 million says nothing
 * of the 2,000,000 users elsewhere. Two different units (5 件, 5 人) stay a dropped and an added fact.
 */
const byWriting: Pairing = {
  own: (atom) => (atom.kind === "number" && isWhole(atom) ? writtenKey(atom, saysUnit(atom)) : undefined),
  others: (atom) => (atom.kind === "number" && isWhole(atom) ? [writtenKey(atom, !saysUnit(atom))] : []),
};

/**
 * The unit of a number put together, of several magnitudes (2万5千人) or at the opening of a range, was looked for and found.
 * Only a number with that unit written after it is another form of it: 2 to 3 min, not 2 to 3 shares.
 */
const byUnitWord: Pairing = {
  own: (atom) => (atom.kind === "number" ? wordKey(atom, isUnitless(atom), !isWhole(atom)) : undefined),
  others: (atom) => {
    if (atom.kind !== "number") return [];
    return (isWhole(atom) ? [true] : [true, false]).map((together) => wordKey(atom, !isUnitless(atom), together));
  },
};

const pairedBy = (keyFor: (atom: Atom) => string | undefined): Pairing => ({
  own: keyFor,
  others: (atom) => {
    const key = keyFor(atom);
    return key === undefined ? [] : [key];
  },
});

/** $5 and 5 dollars, 5% and 5 percent, 5 分 and 5 min: one unit of measure in two words. 5 day students are no 5 days. */
export const measureKey = (atom: Atom): string | undefined =>
  atom.isMeasured === true && atom.isUnsureUnit !== true ? keyOf([atom.value, atom.counted]) : undefined;

/** Both sides say the unit, in two words: 3GB is the 3ギガバイト, not the bare 3 beside it. */
export const SAID: readonly Pairing[] = [pairedBy(measureKey), ...SAID_PAIRINGS];

/** Written the same, with the same unit, which is as sure on both sides. */
export const asWritten = (written: (atom: Atom) => string): Pairing => pairedBy((atom) => keyOf([written(atom), atom.counted, atom.isUnsureUnit]));

export const PAIRINGS: readonly Pairing[] = [...SAID, byCurrency, byWriting, byUnitWord, byHeading];
