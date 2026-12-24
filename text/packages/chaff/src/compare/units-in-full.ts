import type { Atom } from "./atom.ts";
import { unstatedChanges } from "./distinct.ts";
import { compareAtoms } from "./match.ts";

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

const LEADING_NUMBER = /^[\d.]+/u;
/** The 2 of 2万. */
const leadingNumber = ({ text, value = "", isPutTogether }: Atom): string => {
  const [leading] = isPutTogether === true ? [] : (LEADING_NUMBER.exec(text.normalize("NFKC").replaceAll(",", "")) ?? []);
  return leading === undefined || Number(leading) === Number(value) ? value : leading;
};

/** A number that a tag parts from its unit, as it reads without one: bare, and 2万 is not yet any other 20000. */
const withoutUnit = (atom: Atom): Atom => {
  if (atom.isUnitOverBreak !== true) return atom;
  const { kind, text, line, value = "", isPutTogether = false } = atom;
  return { kind, text, line, key: `${value} `, value, bareValue: leadingNumber(atom), isPutTogether, unitless: true, nextWord: "" };
};

/** The values whose numbers differ even where such a number is taken for a bare one, which may have any unit. */
const changedValues = (before: readonly Atom[], after: readonly Atom[], isDistinct: boolean): ReadonlySet<string | undefined> => {
  const [own, other] = [before.map(withoutUnit), after.map(withoutUnit)];
  const { dropped, added } = compareAtoms(own, other);
  const changes = isDistinct ? [...unstatedChanges(dropped, other, ""), ...unstatedChanges(added, own, "")] : [...dropped, ...added];
  return new Set(changes.map((atom) => atom.value));
};

/**
 * The numbers of two documents. Where numbers of one value differ and a tag parts one of them from its unit, min is minutes (5
 * hours and 5 min are not 5<br>hr and 5 days), キロ is the kg of the other document, and 人泊 is not 人. Elsewhere they stay as
 * read: 5 min may be the least amount.
 */
export const withUnitsInFull = (before: readonly Atom[], after: readonly Atom[], isDistinct: boolean): readonly [readonly Atom[], readonly Atom[]] => {
  const parted = [...before, ...after].filter((atom) => atom.isUnitOverBreak === true);
  if (parted.length === 0) return [before, after];
  const facts = new Set(parted.map((atom) => keyOf(atom.value, atom.counted)));
  const values = new Set(parted.map((atom) => atom.value));
  const isOne = (atom: Atom): boolean => atom.kind === "number" && values.has(atom.value);
  const changed = changedValues(before.filter(isOne), after.filter(isOne), isDistinct);
  const nameOfShort = namesOfShort([...before, ...after]);
  const inFull = (atom: Atom): Atom => {
    const { longerUnit, value } = atom;
    if (!isOne(atom) || !changed.has(value)) return atom;
    if (longerUnit !== undefined && facts.has(keyOf(value, atom.counted))) return { ...atom, key: `${value ?? ""} ${longerUnit}`, counted: longerUnit };
    return withUnit(atom, isShort(atom) ? nameOfShort(atom) : atom.mayCount);
  };
  return [before.map(inFull), after.map(inFull)];
};
