import type { Atom } from "./atom.ts";

// In a narrow cell a tag parts a number from its unit (2万<br>人), and the unit is taken for all that stands there. The other
// numbers of that value are then told apart by all that is known of their units, or one of them would pass for it.

const keyOf = (value: string | undefined, name: string | undefined): string => `${value ?? ""}\u0000${name ?? ""}`;
const isShort = (atom: Atom): boolean => atom.shortWord !== undefined && atom.counted === undefined;

const withUnit = (atom: Atom, counted: string | undefined): Atom => (counted === undefined ? atom : { ...atom, counted, isMeasured: true });

/** What キロ says beside a kg or km of the same value; itself where there is none, and nothing where there are both. */
const namesOfShort = (atoms: readonly Atom[]): ((atom: Atom) => string | undefined) => {
  const names = new Map<string, Set<string>>();
  atoms.forEach(({ value, shortWord, counted }) => {
    if (shortWord === undefined || counted === undefined) return;
    const key = keyOf(value, shortWord);
    names.set(key, (names.get(key) ?? new Set()).add(counted));
  });
  return ({ value, shortWord }) => {
    const found = [...(names.get(keyOf(value, shortWord)) ?? [])];
    return found.length > 1 ? undefined : (found[0] ?? shortWord);
  };
};

/** Whether min is minutes in one document: not where the other counts something new that is no time (5 min, now 5 kg min). */
const minutesReader = (own: readonly Atom[], other: readonly Atom[]): ((atom: Atom) => boolean) => {
  const stated = new Set(own.map((atom) => keyOf(atom.value, atom.counted)));
  const isNew = (atom: Atom): boolean => atom.counted !== undefined && atom.isDuration !== true && !stated.has(keyOf(atom.value, atom.counted));
  const counts = new Set(other.filter(isNew).map((atom) => atom.value));
  return (atom) => !counts.has(atom.value);
};

/**
 * The numbers of two documents. Beside a number of the same value that a tag parts from its unit, min is minutes (5 hours and
 * 5 min are not 5<br>hr and 5 days), キロ is the kg of the other document, and 人泊 is not 人. Elsewhere they stay as read.
 */
export const withUnitsInFull = (before: readonly Atom[], after: readonly Atom[]): readonly [readonly Atom[], readonly Atom[]] => {
  const parted = [...before, ...after].filter((atom) => atom.isUnitOverBreak === true);
  if (parted.length === 0) return [before, after];
  const facts = new Set(parted.map((atom) => keyOf(atom.value, atom.counted)));
  const values = new Set(parted.map((atom) => atom.value));
  const nameOfShort = namesOfShort([...before, ...after]);
  const inFull = (atom: Atom): Atom => {
    const { longerUnit, value } = atom;
    if (atom.kind !== "number" || !values.has(value)) return atom;
    if (longerUnit !== undefined && facts.has(keyOf(value, atom.counted))) return { ...atom, key: `${value ?? ""} ${longerUnit}`, counted: longerUnit };
    return withUnit(atom, isShort(atom) ? nameOfShort(atom) : undefined);
  };
  const [first, second] = [before.map(inFull), after.map(inFull)];
  const inMinutes =
    (isMinutes: (atom: Atom) => boolean) =>
    (atom: Atom): Atom =>
      values.has(atom.value) && isMinutes(atom) ? withUnit(atom, atom.mayCount) : atom;
  return [first.map(inMinutes(minutesReader(first, second))), second.map(inMinutes(minutesReader(second, first)))];
};
