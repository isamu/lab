import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Atom } from "../packages/chaff/src/compare/atom.ts";
import { compareAtoms, type Comparison } from "../packages/chaff/src/compare/match.ts";

const KINDS: readonly (readonly [string, string | undefined])[] = [
  ["", undefined],
  ["boxes", undefined],
  ["daily", undefined],
  ["mg", "mg"],
  ["kg", "kg"],
  ["GB", "gb"],
  ["mg?", "mg"],
];
const UNITS = ["mg", "kg", "gb"];
const LONGEST = 3;

const atomOf = (kind: number, line: number): Atom => {
  const [nextWord, counted] = KINDS[kind] ?? ["", undefined];
  return {
    kind: "number",
    key: "5 ",
    text: "5",
    line,
    unitless: true,
    value: "5",
    bareValue: "5",
    nextWord,
    ...(counted === undefined ? {} : { counted }),
    ...(nextWord.endsWith("?") ? { isUnsureUnit: true } : {}),
  };
};

/** Every document of so many fives, in every order. */
const documents = (length: number): readonly (readonly Atom[])[] =>
  length === 0 ? [[]] : documents(length - 1).flatMap((atoms) => KINDS.map((_, kind) => [...atoms, atomOf(kind, length)]));

/** What an atom surely counts. */
const unitOf = (atom: Atom): string | undefined => (atom.isUnsureUnit === true ? undefined : atom.counted);
const countOf = (atoms: readonly Atom[], isIt: (atom: Atom) => boolean): number => atoms.filter(isIt).length;
/** The fives with a unit that the other document has fewer of. */
const surplus = (own: readonly Atom[], other: readonly Atom[]): number =>
  UNITS.reduce((sum, unit) => sum + Math.max(0, countOf(own, (atom) => unitOf(atom) === unit) - countOf(other, (atom) => unitOf(atom) === unit)), 0);

/** Whether every five can go with one that does not count another thing. */
const hasPairing = (before: readonly Atom[], after: readonly Atom[]): boolean =>
  surplus(before, after) <= countOf(after, (atom) => unitOf(atom) === undefined) &&
  surplus(after, before) <= countOf(before, (atom) => unitOf(atom) === undefined);

const wordsOf = (atoms: readonly Atom[]): string => atoms.map((atom) => atom.nextWord).join(" ");
const isWrong = (before: readonly Atom[], after: readonly Atom[]): boolean => {
  const { dropped, added } = compareAtoms(before, after);
  return (dropped.length === 0 && added.length === 0) !== hasPairing(before, after);
};
/** Whether a unit is said to be gained and lost at once, or to have turned into another. */
const isConfused = (before: readonly Atom[], after: readonly Atom[]): boolean => {
  const { dropped, added, reformed } = compareAtoms(before, after);
  const isBoth = dropped.some((atom) => unitOf(atom) !== undefined && added.some((other) => unitOf(other) === unitOf(atom)));
  return isBoth || reformed.some((pair) => unitOf(pair.before) !== undefined && unitOf(pair.after) !== undefined && unitOf(pair.before) !== unitOf(pair.after));
};
/** Dropped and added differ by as much as the counts. mg -> kg, 5 is told as mg turned into kg, although the bare 5 could stand for the mg. */
const hasWrongCount = (before: readonly Atom[], after: readonly Atom[]): boolean => {
  const { dropped, added } = compareAtoms(before, after);
  return dropped.length - added.length !== before.length - after.length;
};
type Check = (before: readonly Atom[], after: readonly Atom[]) => boolean;
const failing = (isBad: Check, lengths: readonly [number, number], made = documents): readonly string[] => {
  const all = made(lengths[1]);
  return made(lengths[0]).flatMap((before) => all.filter((after) => isBad(before, after)).map((after) => `${wordsOf(before)} -> ${wordsOf(after)}`));
};

const LENGTHS = Array.from({ length: LONGEST }, (_, index) => index + 1);

/** kw may be all that was read of kwh, so the two are one unit here. */
const STEM_KINDS: readonly (string | undefined)[] = [undefined, "kw", "kwh", "kg", "gb"];
const stemDocuments = (length: number): readonly (readonly Atom[])[] =>
  length === 0
    ? [[]]
    : stemDocuments(length - 1).flatMap((atoms) =>
        STEM_KINDS.map((counted) => [...atoms, { ...atomOf(0, length), nextWord: counted ?? "", ...(counted === undefined ? {} : { counted }) }]),
      );
const asStem = (atom: Atom): Atom => (atom.counted === "kwh" ? { ...atom, counted: "kw" } : atom);
const sizeOf = ({ dropped, added }: Comparison): string => `${dropped.length} ${added.length}`;
/** Whether kwh is reported otherwise than kw would be: more or fewer changes, or one unit both dropped and added. */
const isStemWrong: Check = (before, after) => {
  const found = compareAtoms(before, after);
  const units = new Set(found.added.map((atom) => asStem(atom).counted));
  const isBoth = found.dropped.some((atom) => atom.counted !== undefined && units.has(asStem(atom).counted));
  return isBoth || sizeOf(found) !== sizeOf(compareAtoms(before.map(asStem), after.map(asStem)));
};

/** A cell with a tag before the unit (3<br>年), the same unit in a sentence, a longer word for it, another unit, and a bare 3 under a heading. */
const CELLS: readonly Partial<Atom>[] = [
  { key: "5 年", counted: "年", shortWord: "年", isUnitOverBreak: true },
  { key: "5 日", counted: "日", shortWord: "日", isUnitOverBreak: true },
];
const REWRITES: readonly (readonly Partial<Atom>[])[] = CELLS.map((cell) => [
  { ...cell, isUnitOverBreak: false },
  { ...cell, isUnitOverBreak: false, key: `${cell.key}間`, counted: `${cell.counted}間` },
  { key: "5 ", unitless: true, nextWord: "" },
]);
const cellOf = (part: Partial<Atom>, line: number): Atom => ({ kind: "number", key: "5 ", text: part.key ?? "5", line, value: "5", bareValue: "5", ...part });
const changesOf = (before: readonly Partial<Atom>[], after: readonly Partial<Atom>[]): number => {
  const { dropped, added } = compareAtoms(before.map(cellOf), after.map(cellOf));
  return dropped.length + added.length;
};

describe("numbers of one value in cells with a tag before the unit", () => {
  const [years = [], days = []] = REWRITES;
  const pairs = years.flatMap((year) => days.map((day) => [year, day] as const));
  it("finds each cell however the others are rewritten, in every order", () => {
    const orders = pairs.flatMap(([year, day]) => [[year, day] as const, [day, year] as const]);
    const wrong = orders.filter((after) => [CELLS, CELLS.toReversed()].some((cells) => changesOf(cells, after) + changesOf(after, cells) > 0));
    assert.deepEqual(wrong, []);
  });
  it("reports a cell that now has another unit", () => {
    const other = { key: "5 人", counted: "head" };
    days.forEach((day) => {
      assert.ok(changesOf(CELLS, [other, day]) > 0);
      assert.ok(changesOf([day, other], CELLS) > 0);
    });
  });
});

describe("one number several times, with units and without", () => {
  LENGTHS.forEach((length) => {
    it(`reports a change exactly where ${length} of them have no pairing`, () => assert.deepEqual(failing(isWrong, [length, length]), []));
  });
  LENGTHS.flatMap((before) => LENGTHS.map((after) => [before, after] as const)).forEach((lengths) => {
    it(`says what changed from ${lengths[0]} to ${lengths[1]} of them, and no unit both dropped and added`, () => {
      assert.deepEqual(failing(isConfused, lengths), []);
      assert.deepEqual(failing(hasWrongCount, lengths), []);
    });
  });
  LENGTHS.flatMap((before) => LENGTHS.map((after) => [before, after] as const)).forEach((lengths) => {
    it(`takes kW and kWh for one unit in ${lengths[0]} and ${lengths[1]} of them`, () => assert.deepEqual(failing(isStemWrong, lengths, stemDocuments), []));
  });
});
