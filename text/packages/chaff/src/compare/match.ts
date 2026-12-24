import type { Atom } from "./atom.ts";

/** The same fact written another way: 1,000円 and 1000円, 2026年4月1日 and 2026/4/1, a reworded heading. */
export type Reformed = { readonly before: Atom; readonly after: Atom };

export type Comparison = {
  /** In the first document and not in the second. */
  readonly dropped: readonly Atom[];
  /** In the second document and not in the first. */
  readonly added: readonly Atom[];
  readonly reformed: readonly Reformed[];
};

export const identity = (atom: Atom): string => `${atom.kind}\u0000${atom.key}`;

const groupBy = <T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  items.forEach((item) => {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [item]);
    else group.push(item);
  });
  return groups;
};

/** Takes and removes the first item the queue for key holds. */
type Queues<T> = { readonly groups: Map<string, T[]>; readonly taken: Map<string, number> };

const queuesOf = <T>(items: readonly T[], keyOf: (item: T) => string): Queues<T> => ({ groups: groupBy(items, keyOf), taken: new Map() });

const peekAt = <T>(queues: Queues<T>, key: string): T | undefined => queues.groups.get(key)?.[queues.taken.get(key) ?? 0];

/** The next item not yet taken under key. A cursor, not shift(): shift moves every item left, which is quadratic over a long queue. */
const takeFrom = <T>(queues: Queues<T>, key: string): T | undefined => {
  const next = queues.taken.get(key) ?? 0;
  const item = queues.groups.get(key)?.[next];
  if (item !== undefined) queues.taken.set(key, next + 1);
  return item;
};

/** Atoms of one fact: written the same way they need no report; written differently they pair as reformed; the rest are surplus. */
const matchGroup = (before: readonly Atom[], after: readonly Atom[]): Comparison => {
  const afterByText = queuesOf(after, (atom) => atom.text);
  const sameText = new Set<Atom>();
  const unmatchedBefore = before.filter((atom) => {
    const twin = takeFrom(afterByText, atom.text);
    if (twin !== undefined) sameText.add(twin);
    return twin === undefined;
  });
  const unmatchedAfter = after.filter((atom) => !sameText.has(atom));
  const pairs = Math.min(unmatchedBefore.length, unmatchedAfter.length);
  return {
    reformed: unmatchedBefore.slice(0, pairs).map((atom, index) => ({ before: atom, after: unmatchedAfter[index] ?? atom })),
    dropped: unmatchedBefore.slice(pairs),
    added: unmatchedAfter.slice(pairs),
  };
};

const unitQueue = (atom: Atom, unitless: boolean, currency: string | undefined): string =>
  [atom.value, atom.bareValue, unitless ? "bare" : "unit", currency ?? ""].join("\u0000");

/** The opening of a range has the unit of its end, so it lacks one only where that is a currency written so it was not read. */
const mayLackUnit = (atom: Atom): boolean => atom.kind === "number" && (atom.opensRange !== true || atom.currency !== undefined);

/** Whether one of the two may be the other without its unit. */
const mayPair = (one: Atom, other: Atom): boolean =>
  [one, other].every((atom) => atom.opensRange !== true) || (one.currency !== undefined && one.currency === other.currency);

/**
 * A number one side wrote with a unit the language package read (30 ＧＢ) and the other wrote so the unit was not read
 * (30GB) is one number in another form. Both must be written with the same magnitude too: a unitless 2 million says nothing
 * of the 2,000,000 users elsewhere. Two different units (5 件, 5 人) stay a dropped and an added fact, and so do two
 * currencies, although only one of them was read as a unit (dollars, pesos).
 */
const pairUnits = (comparison: Comparison): Comparison => {
  const candidates = comparison.added.filter(mayLackUnit);
  const addedNumbers = queuesOf(candidates, (atom) => unitQueue(atom, atom.unitless === true, atom.currency));
  const currencies = [undefined, ...new Set(candidates.flatMap((atom) => atom.currency ?? []))];
  const otherOf = (atom: Atom): Atom | undefined => {
    const allowed = atom.currency === undefined ? currencies : [atom.currency, undefined];
    const queue = allowed
      .map((currency) => unitQueue(atom, atom.unitless !== true, currency))
      .find((key) => {
        const next = peekAt(addedNumbers, key);
        return next !== undefined && mayPair(atom, next);
      });
    return queue === undefined ? undefined : takeFrom(addedNumbers, queue);
  };
  const paired = new Set<Atom>();
  const reformed = comparison.dropped.flatMap((atom): Reformed[] => {
    // Two unitless numbers of one value share a key and were already paired; only the other side's kind can match.
    const found = mayLackUnit(atom) ? otherOf(atom) : undefined;
    if (found === undefined) return [];
    paired.add(atom).add(found);
    return [{ before: atom, after: found }];
  });
  return {
    dropped: comparison.dropped.filter((atom) => !paired.has(atom)),
    added: comparison.added.filter((atom) => !paired.has(atom)),
    reformed: [...comparison.reformed, ...reformed],
  };
};

const byLine = (left: Atom, right: Atom): number => left.line - right.line;

/**
 * The facts of two documents compared as multisets: where a fact is written does not matter, how many times it is
 * stated does. Pure: the same atoms always give the same comparison.
 */
export const compareAtoms = (before: readonly Atom[], after: readonly Atom[]): Comparison => {
  const beforeGroups = groupBy(before, identity);
  const afterGroups = groupBy(after, identity);
  const keys = [...new Set([...beforeGroups.keys(), ...afterGroups.keys()])];
  const groups = keys.map((key) => matchGroup(beforeGroups.get(key) ?? [], afterGroups.get(key) ?? []));
  const paired = pairUnits({
    dropped: groups.flatMap((group) => group.dropped),
    added: groups.flatMap((group) => group.added),
    reformed: groups.flatMap((group) => group.reformed),
  });
  return {
    dropped: paired.dropped.toSorted(byLine),
    added: paired.added.toSorted(byLine),
    reformed: paired.reformed.toSorted((left, right) => byLine(left.before, right.before)),
  };
};
