import type { Atom } from "./atom.ts";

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

/** The key an atom waits under, and the keys under which its other form may wait. */
export type Pairing = { readonly own: (atom: Atom) => string | undefined; readonly others: (atom: Atom) => readonly string[] };

type KeyOf = (atom: Atom) => string | undefined;

/**
 * Pairs by a key, but never two numbers known to count different things: first those that count the same, or are both
 * unknown, then a known one with an unknown one, from either side.
 */
const onlyAlike = (own: KeyOf, other: KeyOf): readonly Pairing[] => {
  const alike = (key: string | undefined, counted: string): string | undefined => (key === undefined ? undefined : keyOf([key, counted]));
  const listed = (key: string | undefined): readonly string[] => (key === undefined ? [] : [key]);
  const isUnknown = (atom: Atom): boolean => atom.counted === undefined;
  return [
    { own: (atom) => alike(own(atom), atom.counted ?? ""), others: (atom) => listed(alike(other(atom), atom.counted ?? "")) },
    { own: (atom) => (isUnknown(atom) ? own(atom) : undefined), others: (atom) => listed(other(atom)) },
    { own, others: (atom) => (isUnknown(atom) ? listed(other(atom)) : []) },
  ];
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
const byWriting: readonly Pairing[] = onlyAlike(
  (atom) => (atom.kind === "number" && isWhole(atom) ? writtenKey(atom, saysUnit(atom)) : undefined),
  (atom) => (atom.kind === "number" && isWhole(atom) ? writtenKey(atom, !saysUnit(atom)) : undefined),
);

/** 25000 of one key whose units were not read: 25000GB and 25000 are one, 25000GB and 25000世帯 are not. */
const unreadKey = (atom: Atom): string | undefined => (atom.kind === "number" && isUnitless(atom) ? atom.key : undefined);
const byUnread: readonly Pairing[] = onlyAlike(unreadKey, unreadKey);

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

export const PAIRINGS: readonly Pairing[] = [...byUnread, byCurrency, ...byWriting, byUnitWord];
