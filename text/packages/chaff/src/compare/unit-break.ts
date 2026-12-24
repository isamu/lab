import type { Atom } from "./atom.ts";

// A number that a line break tag parts from its unit: 2万5千<br>円, 5<br>minutes.

/** The key an atom waits under, and the keys under which its other form may wait. */
export type Pairing = { readonly own: (atom: Atom) => string | undefined; readonly others: (atom: Atom) => readonly string[] };

const keyOf = (parts: readonly unknown[]): string => parts.map(String).join("\u0000");
const isCutOff = (atom: Atom): boolean => atom.isUnitOverBreak === true;
/** km and kg, not か月. */
const SYMBOL = /^\p{Script=Latin}/u;
const IDEOGRAPHS = /^\p{Script=Han}+$/u;
/** 年 and 年間 are one unit here: what stands behind a tag is seldom written out as in a sentence. */
const stemOf = (unit: string): string => (IDEOGRAPHS.test(unit) ? (Array.from(unit)[0] ?? unit) : unit);
const unitKey = (atom: Atom, cutOff: boolean): string => keyOf([atom.value, stemOf(atom.counted ?? ""), cutOff]);

/** 5<br>minutes in a cell, and a 5 minute break. */
const byOneUnit: Pairing = {
  own: (atom) => (atom.counted === undefined ? undefined : unitKey(atom, isCutOff(atom))),
  others: (atom) => {
    if (atom.counted === undefined) return [];
    return (isCutOff(atom) ? [true, false] : [true]).map((cutOff) => unitKey(atom, cutOff));
  },
};

const saysNone = (atom: Atom): boolean => atom.kind === "number" && atom.counted === undefined && atom.currency === undefined;

/** One side is over a tag, and one of the two may count anything. */
const crossed = (isOne: (atom: Atom) => boolean, isOther: (atom: Atom) => boolean): Pairing => {
  const sideOf = (atom: Atom): boolean | undefined => {
    if (isOne(atom)) return true;
    return isOther(atom) ? false : undefined;
  };
  const keyFor = (atom: Atom, side: boolean): string => keyOf([atom.value, side]);
  return {
    own: (atom) => {
      const side = sideOf(atom);
      return side === undefined ? undefined : keyFor(atom, side);
    },
    others: (atom) => {
      const side = sideOf(atom);
      return side === undefined ? [] : [keyFor(atom, !side)];
    },
  };
};

/** 2万5千<br>円 in a cell, and 2万5千 or 25,000 under a heading that says 円. */
const byHeading = crossed(isCutOff, saysNone);
/** 5<br>キロ, which may be km or kg, and 5kg. */
const byUnsaid = crossed(
  (atom) => isCutOff(atom) && saysNone(atom),
  (atom) => atom.isMeasured === true && atom.currency === undefined && SYMBOL.test(atom.counted ?? ""),
);

export const BREAK_PAIRINGS: readonly Pairing[] = [byOneUnit, byHeading, byUnsaid];

/** Whether two numbers of one value count the same, one of them over a tag. */
export const isOneOverBreak = (one: Atom, other: Atom): boolean => byOneUnit.others(one).some((key) => key === byOneUnit.own(other));
