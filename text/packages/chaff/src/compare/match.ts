import type { Atom } from "./atom.ts";
import { PAIRINGS, type Pairing } from "./unit-pairs.ts";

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

/** Two numbers whose units were not read are one fact only where nothing says that they count different things. Those with one word behind them go together first. */
const countedIdentity = (atom: Atom): string => {
  const unit = atom.counted ?? `?${atom.nextWord ?? ""}`;
  return atom.unitless === true ? `${identity(atom)}\u0000${unit}` : identity(atom);
};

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

const pairBy = (comparison: Comparison, { own, others }: Pairing): Comparison => {
  const queues = queuesOf(
    comparison.added.filter((atom) => own(atom) !== undefined),
    (atom) => own(atom) ?? "",
  );
  const otherOf = (atom: Atom): Atom | undefined => {
    const key = others(atom).find((name) => peekAt(queues, name) !== undefined);
    return key === undefined ? undefined : takeFrom(queues, key);
  };
  const paired = new Set<Atom>();
  const reformed = comparison.dropped.flatMap((atom): Reformed[] => {
    const found = otherOf(atom);
    if (found === undefined) return [];
    paired.add(atom).add(found);
    const isUnchanged = atom.unitless === true && found.unitless === true && atom.text === found.text;
    return isUnchanged ? [] : [{ before: atom, after: found }];
  });
  return {
    dropped: comparison.dropped.filter((atom) => !paired.has(atom)),
    added: comparison.added.filter((atom) => !paired.has(atom)),
    reformed: [...comparison.reformed, ...reformed],
  };
};

const pairUnits = (comparison: Comparison): Comparison => PAIRINGS.reduce(pairBy, comparison);

const isBare = (atom: Atom): boolean => atom.unitless === true && atom.counted === undefined && (atom.nextWord ?? "") === "";

/**
 * 「容量は5GB、定員は5」 and 「容量（GB）は5、定員は5人」: the two bare 5 were paired, which leaves 5GB and 5人. Each of those goes
 * as well with a bare one, so for each pair of bare numbers one such pair is no change.
 */
const freedByBare = (comparison: Comparison, before: readonly Atom[], after: readonly Atom[]): Comparison => {
  const bareBefore = groupBy(before.filter(isBare), (atom) => atom.key);
  const bareAfter = groupBy(after.filter(isBare), (atom) => atom.key);
  const isKnown = (atom: Atom): boolean => atom.kind === "number" && atom.counted !== undefined && atom.isPutTogether !== true;
  const valueKey = (atom: Atom): string => `${atom.value ?? ""} `;
  const [dropped, added] = [comparison.dropped, comparison.added].map((atoms) => groupBy(atoms.filter(isKnown), valueKey));
  const freed = new Set(
    [...(dropped ?? new Map<string, Atom[]>())].flatMap(([key, atoms]) => {
      const others = added?.get(key) ?? [];
      const count = Math.min(atoms.length, others.length, bareBefore.get(key)?.length ?? 0, bareAfter.get(key)?.length ?? 0);
      return [...atoms.slice(0, count), ...others.slice(0, count)];
    }),
  );
  const isLeft = (atom: Atom): boolean => !freed.has(atom);
  return { ...comparison, dropped: comparison.dropped.filter(isLeft), added: comparison.added.filter(isLeft) };
};

const byLine = (left: Atom, right: Atom): number => left.line - right.line;

/**
 * The facts of two documents compared as multisets: where a fact is written does not matter, how many times it is
 * stated does. Pure: the same atoms always give the same comparison.
 */
export const compareAtoms = (before: readonly Atom[], after: readonly Atom[]): Comparison => {
  const beforeGroups = groupBy(before, countedIdentity);
  const afterGroups = groupBy(after, countedIdentity);
  const keys = [...new Set([...beforeGroups.keys(), ...afterGroups.keys()])];
  const groups = keys.map((key) => matchGroup(beforeGroups.get(key) ?? [], afterGroups.get(key) ?? []));
  const matched = pairUnits({
    dropped: groups.flatMap((group) => group.dropped),
    added: groups.flatMap((group) => group.added),
    reformed: groups.flatMap((group) => group.reformed),
  });
  const paired = freedByBare(matched, before, after);
  return {
    dropped: paired.dropped.toSorted(byLine),
    added: paired.added.toSorted(byLine),
    reformed: paired.reformed.toSorted((left, right) => byLine(left.before, right.before)),
  };
};
