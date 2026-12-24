import type { Atom } from "./atom.ts";

// A number that a line break tag parts from its unit: 2万5千<br>円, 5<br>minutes.

/** The key an atom waits under, and the keys under which its other form may wait. */
export type Pairing = { readonly own: (atom: Atom) => string | undefined; readonly others: (atom: Atom) => readonly string[] };

const keyOf = (parts: readonly unknown[]): string => parts.map(String).join("\u0000");
const isCutOff = (atom: Atom): boolean => atom.isUnitOverBreak === true;
const unitKey = (atom: Atom, cutOff: boolean): string => keyOf([atom.value, atom.counted, cutOff]);

/** 5<br>minutes in a cell, and a 5 minute break. */
const byOneUnit: Pairing = {
  own: (atom) => (atom.counted === undefined ? undefined : unitKey(atom, isCutOff(atom))),
  others: (atom) => {
    if (atom.counted === undefined) return [];
    return (isCutOff(atom) ? [true, false] : [true]).map((cutOff) => unitKey(atom, cutOff));
  },
};

const isBare = (atom: Atom): boolean => atom.unitless === true && atom.counted === undefined && atom.currency === undefined;

/** 2万5千<br>円 in a cell, and 2万5千 or 25,000 under a heading that says 円. */
export const byHeading: Pairing = {
  own: (atom) => (isCutOff(atom) || isBare(atom) ? keyOf([atom.value, isCutOff(atom)]) : undefined),
  others: (atom) => (isCutOff(atom) || isBare(atom) ? [keyOf([atom.value, !isCutOff(atom)])] : []),
};

const shortKey = (atom: Atom, isShort: boolean, cutOff: boolean): string => keyOf([atom.value, atom.shortWord, isShort, cutOff]);
const isShort = (atom: Atom): boolean => atom.counted === undefined || atom.counted === atom.shortWord;

/** 5<br>キロ and 5kg, 5<br>年 and 5年間. */
const byShortWord: Pairing = {
  own: (atom) => (atom.shortWord === undefined ? undefined : shortKey(atom, isShort(atom), isCutOff(atom))),
  others: (atom) => {
    if (atom.shortWord === undefined) return [];
    return (isCutOff(atom) ? [true, false] : [true]).map((cutOff) => shortKey(atom, !isShort(atom), cutOff));
  },
};

/** Before any pairing with a bare number, which the other columns of a table may need. */
export const SAID_PAIRINGS: readonly Pairing[] = [byOneUnit, byShortWord];
export const BREAK_PAIRINGS: readonly Pairing[] = [...SAID_PAIRINGS, byHeading];

/** Whether two numbers of one value count the same, one of them over a tag. */
export const isOneOverBreak = (one: Atom, other: Atom): boolean =>
  SAID_PAIRINGS.some(({ own, others }) => own(other) !== undefined && others(one).some((key) => key === own(other)));
