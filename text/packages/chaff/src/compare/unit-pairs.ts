import type { Atom } from "./atom.ts";

// Which number with a unit may be a number whose unit was not read, in another form.

const isUnitless = (atom: Atom): boolean => atom.unitless === true;
/** A currency named after a number is said, although it was not read as the unit. */
const saysUnit = (atom: Atom): boolean => !isUnitless(atom) || atom.currency !== undefined;

const lettersOf = (word: string): string => word.normalize("NFKC").toLowerCase();

/** hr of hours, min of minutes: the same first letter, and the rest in the order of the word. */
const isShortFor = (short: string, word: string): boolean => {
  const read = Array.from(short).reduce((at, letter) => (at === -1 ? -1 : word.indexOf(letter, at) + 1 || -1), 0);
  return short !== "" && short.charAt(0) === word.charAt(0) && read !== -1;
};

const isSameUnit = (unit: string, word: string): boolean => word.startsWith(unit) || isShortFor(word, unit);

const keyOf = (parts: readonly unknown[]): string => parts.map(String).join("\u0000");
const currencyKey = (atom: Atom, unitless: boolean): string => keyOf([atom.value, atom.currency, unitless]);
const writtenKey = (atom: Atom, unit: boolean, whole: boolean): string => keyOf([atom.value, atom.bareValue, unit, whole]);

const unitOf = (atom: Atom): string => lettersOf(atom.key.slice((atom.value ?? "").length + 1));

/** Where an atom waits, and whether the one found there is really its other form. */
export type Pairing = {
  readonly own: (atom: Atom) => string | undefined;
  readonly others: (atom: Atom) => readonly string[];
  /** What tells apart atoms that wait under one key; every one of a kind is as good as another. */
  readonly kindOf: (atom: Atom) => string;
  readonly fits: (atom: Atom, kind: string) => boolean;
};

const ANY = { kindOf: () => "", fits: () => true };

/** 2 billion dollars and 2 billion US dollars: one currency, read as a unit on one side only. */
const byCurrency: Pairing = {
  own: (atom) => (atom.currency === undefined ? undefined : currencyKey(atom, isUnitless(atom))),
  others: (atom) => (atom.currency === undefined ? [] : [currencyKey(atom, !isUnitless(atom))]),
  ...ANY,
};

const isWhole = (atom: Atom): boolean => atom.isPutTogether !== true;

/**
 * A number one side wrote with a unit the language package read (30 ＧＢ) and the other wrote so the unit was not read
 * (30GB) is one number in another form. Both must be written with the same magnitude too: a unitless 2 million says nothing
 * of the 2,000,000 users elsewhere. Two different units (5 件, 5 人) stay a dropped and an added fact.
 */
const byWriting: Pairing = {
  own: (atom) => (atom.kind === "number" && isWhole(atom) ? writtenKey(atom, saysUnit(atom), true) : undefined),
  others: (atom) => (atom.kind === "number" && isWhole(atom) ? [writtenKey(atom, !saysUnit(atom), true)] : []),
  ...ANY,
};

/**
 * The unit of a number put together, of several magnitudes (2万5千人) or at the opening of a range, was looked for and found.
 * Only a number with that unit written after it is another form of it: 2 to 3 min, not 2 to 3 shares.
 */
const byUnitWord: Pairing = {
  own: (atom) => (atom.kind === "number" ? keyOf([atom.value, isUnitless(atom)]) : undefined),
  others: (atom) => (atom.kind === "number" ? [keyOf([atom.value, !isUnitless(atom)])] : []),
  kindOf: (atom) => keyOf([isWhole(atom), isUnitless(atom) ? lettersOf(atom.nextWord ?? "") : unitOf(atom)]),
  fits: (atom, kind) => {
    const [whole = "", other = ""] = kind.split("\u0000");
    if (isWhole(atom) && whole === "true") return false;
    return isUnitless(atom) ? isSameUnit(other, lettersOf(atom.nextWord ?? "")) : isSameUnit(unitOf(atom), other);
  },
};

export const PAIRINGS: readonly Pairing[] = [byCurrency, byWriting, byUnitWord];
