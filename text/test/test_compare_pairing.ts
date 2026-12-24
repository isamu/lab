import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Atom } from "../packages/chaff/src/compare/atom.ts";
import { compareAtoms } from "../packages/chaff/src/compare/match.ts";

const KINDS: readonly (readonly [string, string | undefined])[] = [
  ["", undefined],
  ["boxes", undefined],
  ["daily", undefined],
  ["mg", "mg"],
  ["kg", "kg"],
  ["GB", "gb"],
];
const UNITS = ["mg", "kg", "gb"];
const LONGEST = 3;

const atomOf = (kind: number, line: number): Atom => {
  const [nextWord, counted] = KINDS[kind] ?? ["", undefined];
  return { kind: "number", key: "5 ", text: "5", line, unitless: true, value: "5", bareValue: "5", nextWord, ...(counted === undefined ? {} : { counted }) };
};

/** Every document of so many fives, in every order. */
const documents = (length: number): readonly (readonly Atom[])[] =>
  length === 0 ? [[]] : documents(length - 1).flatMap((atoms) => KINDS.map((_, kind) => [...atoms, atomOf(kind, length)]));

const countOf = (atoms: readonly Atom[], isIt: (atom: Atom) => boolean): number => atoms.filter(isIt).length;
/** The fives with a unit that the other document has fewer of. */
const surplus = (own: readonly Atom[], other: readonly Atom[]): number =>
  UNITS.reduce((sum, unit) => sum + Math.max(0, countOf(own, (atom) => atom.counted === unit) - countOf(other, (atom) => atom.counted === unit)), 0);

/** Whether every five can go with one that does not count another thing, once those with one word behind them are together. */
const hasPairing = (before: readonly Atom[], after: readonly Atom[]): boolean => {
  const spoken = ["boxes", "daily"].reduce(
    (sum, word) =>
      sum +
      Math.min(
        countOf(before, (atom) => atom.nextWord === word),
        countOf(after, (atom) => atom.nextWord === word),
      ),
    0,
  );
  const open = (atoms: readonly Atom[]): number => countOf(atoms, (atom) => atom.counted === undefined) - spoken;
  return surplus(before, after) <= open(after) && surplus(after, before) <= open(before);
};

const wordsOf = (atoms: readonly Atom[]): string => atoms.map((atom) => atom.nextWord).join(" ");
const isWrong = (before: readonly Atom[], after: readonly Atom[]): boolean => {
  const { dropped, added } = compareAtoms(before, after);
  return (dropped.length === 0 && added.length === 0) !== hasPairing(before, after);
};
const wrongPairs = (length: number): readonly string[] => {
  const all = documents(length);
  return all.flatMap((before) => all.filter((after) => isWrong(before, after)).map((after) => `${wordsOf(before)} -> ${wordsOf(after)}`));
};

describe("one number several times, with units and without", () => {
  Array.from({ length: LONGEST }, (_, index) => index + 1).forEach((length) => {
    it(`reports a change exactly where ${length} of them have no pairing`, () => assert.deepEqual(wrongPairs(length), []));
  });
});
