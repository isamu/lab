import type { Atom } from "./atom.ts";
import type { Pairing } from "./unit-break.ts";
import { asWritten, PAIRINGS, SAID } from "./unit-pairs.ts";
import { exchangeUnits, type Pair } from "./unit-exchange.ts";

/** The same fact written another way: 1,000円 and 1000円, 2026年4月1日 and 2026/4/1, a reworded heading. */
export type Reformed = { readonly before: Atom; readonly after: Atom };

export type Comparison = {
  /** In the first document and not in the second. */
  readonly dropped: readonly Atom[];
  /** In the second document and not in the first. */
  readonly added: readonly Atom[];
  readonly reformed: readonly Reformed[];
};

/** same: the pairs that need no report. */
type Matched = Comparison & { readonly same: readonly Pair[] };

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

const FIGURE = /^[0-9０-９.,．，]+/u;
/** How a fact is written. The unit a word list knows is shown behind its number (5.0 mg), and is not part of how the number is. */
const writtenAs = (atom: Atom): string =>
  atom.unitless === true && atom.counted !== undefined && atom.value === atom.bareValue ? (FIGURE.exec(atom.text)?.[0] ?? atom.text) : atom.text;

/** Atoms of one fact: written the same way they need no report; written differently they pair as reformed; the rest are surplus. */
const matchGroup = (before: readonly Atom[], after: readonly Atom[]): Matched => {
  const afterByText = queuesOf(after, writtenAs);
  const sameText = new Set<Atom>();
  const same: Pair[] = [];
  const unmatchedBefore = before.filter((atom) => {
    const twin = takeFrom(afterByText, writtenAs(atom));
    if (twin !== undefined) {
      sameText.add(twin);
      same.push({ before: atom, after: twin });
    }
    return twin === undefined;
  });
  const unmatchedAfter = after.filter((atom) => !sameText.has(atom));
  const pairs = Math.min(unmatchedBefore.length, unmatchedAfter.length);
  return {
    same,
    reformed: unmatchedBefore.slice(0, pairs).map((atom, index) => ({ before: atom, after: unmatchedAfter[index] ?? atom })),
    dropped: unmatchedBefore.slice(pairs),
    added: unmatchedAfter.slice(pairs),
  };
};

const pairBy = (comparison: Matched, { own, others }: Pairing): Matched => {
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
    // Two unitless numbers of one value share a key and were already paired; only the other side's kind can match.
    const found = otherOf(atom);
    if (found === undefined) return [];
    paired.add(atom).add(found);
    return [{ before: atom, after: found }];
  });
  return {
    same: comparison.same,
    dropped: comparison.dropped.filter((atom) => !paired.has(atom)),
    added: comparison.added.filter((atom) => !paired.has(atom)),
    reformed: [...comparison.reformed, ...reformed],
  };
};

const pairUnits = (comparison: Matched): Matched => PAIRINGS.reduce(pairBy, comparison);

/** Whether a pair needs no report: one fact, written the same way. */
const isSameWriting = ({ before, after }: Pair): boolean => identity(before) === identity(after) && writtenAs(before) === writtenAs(after);

const AS_WRITTEN = asWritten((atom) => `${identity(atom)}\u0000${writtenAs(atom)}`);

/**
 * Where a tag parts a number from its unit, the pairs that both say their unit, before a bare number of the same value takes
 * one of the two. Elsewhere a number whose unit is unsure needs the order of the document.
 */
const pairSaid = (before: readonly Atom[], after: readonly Atom[]): Matched => {
  const valuesOf = (isOne: (atom: Atom) => boolean): ReadonlySet<string | undefined> => new Set([...before, ...after].filter(isOne).map((atom) => atom.value));
  const cutOff = valuesOf((atom) => atom.isUnitOverBreak === true);
  const unsure = valuesOf((atom) => atom.isUnsureUnit === true);
  const isIn = (atom: Atom): boolean => cutOff.has(atom.value) && !unsure.has(atom.value);
  const isOut = (atom: Atom): boolean => !isIn(atom);
  const written = pairBy({ same: [], dropped: before.filter(isIn), added: after.filter(isIn), reformed: [] }, AS_WRITTEN);
  const said = SAID.reduce(pairBy, { ...written, same: written.reformed, reformed: [] });
  return { ...said, dropped: [...before.filter(isOut), ...said.dropped], added: [...after.filter(isOut), ...said.added] };
};

/** The comparison after partners were exchanged by what they count. A pair no exchange touched is reported as it was. */
const withExchanges = (matched: Matched): Comparison => {
  const reformed = new Set(matched.reformed);
  const untouched = new Set<Pair>([...matched.same, ...matched.reformed]);
  const { pairs, dropped, added } = exchangeUnits({ ...matched, pairs: [...untouched] });
  return { dropped, added, reformed: pairs.filter((pair) => (untouched.has(pair) ? reformed.has(pair) : !isSameWriting(pair))) };
};

const byLine = (left: Atom, right: Atom): number => left.line - right.line;

/**
 * The facts of two documents compared as multisets: where a fact is written does not matter, how many times it is
 * stated does. Pure: the same atoms always give the same comparison.
 */
export const compareAtoms = (before: readonly Atom[], after: readonly Atom[]): Comparison => {
  const said = pairSaid(before, after);
  const beforeGroups = groupBy(said.dropped, identity);
  const afterGroups = groupBy(said.added, identity);
  const keys = [...new Set([...beforeGroups.keys(), ...afterGroups.keys()])];
  const groups = keys.map((key) => matchGroup(beforeGroups.get(key) ?? [], afterGroups.get(key) ?? []));
  const matched = pairUnits({
    same: [...said.same, ...groups.flatMap((group) => group.same)],
    dropped: groups.flatMap((group) => group.dropped),
    added: groups.flatMap((group) => group.added),
    reformed: [...said.reformed, ...groups.flatMap((group) => group.reformed)],
  });
  const paired = withExchanges(matched);
  return {
    dropped: paired.dropped.toSorted(byLine),
    added: paired.added.toSorted(byLine),
    reformed: paired.reformed.toSorted((left, right) => byLine(left.before, right.before)),
  };
};
