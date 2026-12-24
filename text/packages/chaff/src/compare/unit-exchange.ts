import type { Atom } from "./atom.ts";
import { isOneOverBreak } from "./unit-break.ts";

// 25000世帯 and 25000GB pair as two numbers whose units were not read. Here the word lists say that they are not one, and
// partners are exchanged so that each number goes with one that counts the same.

export type Pair = { readonly before: Atom; readonly after: Atom };
export type Matching = { readonly pairs: readonly Pair[]; readonly dropped: readonly Atom[]; readonly added: readonly Atom[] };

/** The atoms waiting under each key. pop, not shift: shift moves every atom left, which is quadratic over a long list. */
type Waiting = Map<string, Atom[]>;

const waitingBy = (atoms: readonly Atom[], keyOf: (atom: Atom) => string | undefined): Waiting => {
  const waiting: Waiting = new Map();
  atoms.toReversed().forEach((atom) => {
    const key = keyOf(atom);
    if (key === undefined) return;
    const same = waiting.get(key);
    if (same === undefined) waiting.set(key, [atom]);
    else same.push(atom);
  });
  return waiting;
};
const take = (waiting: Waiting, key: string | undefined): Atom | undefined => (key === undefined ? undefined : waiting.get(key)?.pop());

export const isSure = (atom: Atom): boolean => atom.counted !== undefined && atom.isUnsureUnit !== true;
const valueOf = (atom: Atom): string => atom.value ?? atom.key;
/** One value of one known unit, in any of its words where they all say the same. */
const factOf = (atom: Atom): string | undefined => {
  if (atom.kind !== "number" || !isSure(atom)) return undefined;
  return [valueOf(atom), atom.counted, atom.isMeasured === true ? "" : atom.key].join("\u0000");
};
const unitOf = (atom: Atom): string | undefined => (!isSure(atom) ? undefined : [valueOf(atom), atom.counted].join("\u0000"));
const isOneUnit = ({ before, after }: Pair): boolean => (isSure(before) && isSure(after) && before.counted === after.counted) || isOneOverBreak(before, after);
/** kW, mm and Mb: the symbols that longer ones start with. */
const STEM = /^[a-z\u03bc]{2}/u;
/** 5 kW·h is 5 kWh, 5 mM is 5 mmol/L and 100 Mbps is 100 Mb/s: the first two letters may be all that was read of a unit. */
export const stemOf = (atom: Atom): string | undefined => (isSure(atom) ? STEM.exec(atom.counted ?? "")?.[0] : undefined);
const isStem = (atom: Atom): boolean => stemOf(atom) !== undefined && stemOf(atom) === atom.counted;
export const isReadUnit = (atom: Atom): boolean => atom.unitless !== true;
const mayBeOne = ({ before, after }: Pair): boolean =>
  stemOf(before) === stemOf(after) && (isStem(before) || isStem(after)) && !(isReadUnit(before) && isReadUnit(after));
const isClash = (pair: Pair): boolean => isSure(pair.before) && isSure(pair.after) && !isOneUnit(pair) && !mayBeOne(pair);
type KeyOf = (atom: Atom) => string | undefined;
const sureValue: KeyOf = (atom) => (atom.unitless === true && isSure(atom) ? valueOf(atom) : undefined);
/** whole: the atom is the short one. isRead: the structure reader took its unit. */
const stemKey =
  (whole: boolean, isRead: boolean): KeyOf =>
  (atom) => {
    const stem = stemOf(atom);
    return stem === undefined || isStem(atom) !== whole || isReadUnit(atom) !== isRead ? undefined : [valueOf(atom), stem].join("\u0000");
  };
const READ_SIDES: readonly (readonly [boolean, boolean])[] = [
  [false, false],
  [true, false],
  [false, true],
];
/** The keys of the 5 kW of one document and the 5 kWh of the other, in both directions. Two units read in full are what they say. */
export const STEM_KEYS: readonly (readonly [KeyOf, KeyOf])[] = [false, true].flatMap((isShort) =>
  READ_SIDES.map(([before, after]) => [stemKey(isShort, before), stemKey(!isShort, after)] as const),
);

type Found = { readonly pairs: readonly Pair[]; readonly before: readonly Atom[]; readonly after: readonly Atom[] };

/** Pairs the atoms of one key, and says which are left. */
const pairBy = (before: readonly Atom[], after: readonly Atom[], keyOf: KeyOf, keyOfAfter: KeyOf = keyOf): Found => {
  const waiting = waitingBy(after, keyOfAfter);
  const taken = new Set<Atom>();
  const pairs = before.flatMap((atom): Pair[] => {
    const other = take(waiting, keyOf(atom));
    if (other === undefined) return [];
    taken.add(atom).add(other);
    return [{ before: atom, after: other }];
  });
  return { pairs, before: before.filter((atom) => !taken.has(atom)), after: after.filter((atom) => !taken.has(atom)) };
};

/** 5 boxes and 5 kg, now 5 kg: where 5 boxes took the 5 kg, the 5 kg left over takes its place, and 5 boxes is what was dropped. */
const withLeftOver = ({ pairs, dropped, added }: Matching, [keyOf, keyOfAfter]: readonly [KeyOf, KeyOf]): Matching => {
  const [waitingBefore, waitingAfter] = [waitingBy(dropped, keyOf), waitingBy(added, keyOfAfter)];
  const gone = new Set<Atom>();
  const freed: { readonly before: Atom[]; readonly after: Atom[] } = { before: [], after: [] };
  const exchanged = pairs.map((pair): Pair => {
    if (isOneUnit(pair) || (keyOf !== factOf && mayBeOne(pair))) return pair;
    const before = take(waitingBefore, keyOfAfter(pair.after));
    if (before !== undefined) {
      gone.add(before);
      freed.before.push(pair.before);
      return { before, after: pair.after };
    }
    const after = take(waitingAfter, keyOf(pair.before));
    if (after === undefined) return pair;
    gone.add(after);
    freed.after.push(pair.after);
    return { before: pair.before, after };
  });
  const isLeft = (atom: Atom): boolean => !gone.has(atom);
  const rest = pairBy([...dropped.filter(isLeft), ...freed.before], [...added.filter(isLeft), ...freed.after], keyOf, keyOfAfter);
  // A bare 5 that was freed goes with a 5 still left, unless its unit was read: 5 min is not the 5 days.
  const bareAfter = new Set(freed.after.filter((atom) => !isSure(atom)));
  const bareBefore = new Set(freed.before.filter((atom) => !isSure(atom)));
  const toAfter = pairBy(rest.before, rest.after, sureValue, (atom) => (bareAfter.has(atom) ? valueOf(atom) : undefined));
  const toBefore = pairBy(toAfter.before, toAfter.after, (atom) => (bareBefore.has(atom) ? valueOf(atom) : undefined), sureValue);
  return { pairs: [...exchanged, ...rest.pairs, ...toAfter.pairs, ...toBefore.pairs], dropped: toBefore.before, added: toBefore.after };
};

/**
 * Pairs the numbers of a value anew so that no two known, different units are one pair. A number that says no known unit goes
 * with any: in 「容量は5GB、定員は5」 the bare 5 may be the 5人 of the other document. Those left had no such partner.
 */
const pairAnew = (pairs: readonly Pair[]): Matching => {
  const alike = pairBy(
    pairs.map(({ before }) => before),
    pairs.map(({ after }) => after),
    unitOf,
  );
  const only = (atoms: readonly Atom[], sure: boolean): readonly Atom[] => atoms.filter((atom) => isSure(atom) === sure);
  // 5 kWh goes with 5 kW·h before it goes with a bare 5, which the 5 km beside it may need.
  const stems = STEM_KEYS.reduce((found, keys): Found => {
    const next = pairBy(found.before, found.after, ...keys);
    return { ...next, pairs: [...found.pairs, ...next.pairs] };
  }, alike);
  const known = pairBy(only(stems.before, true), only(stems.after, false), valueOf);
  const unknown = pairBy(only(stems.before, false), [...only(stems.after, true), ...known.after], valueOf);
  return { pairs: [...stems.pairs, ...known.pairs, ...unknown.pairs], dropped: [...known.before, ...unknown.before], added: unknown.after };
};

/** The matching with partners exchanged wherever a pair says two known, different units. The other pairs stay as they are. */
export const exchangeUnits = ({ pairs, dropped, added }: Matching): Matching => {
  const clashing = new Set(pairs.filter(isClash).map(({ before }) => valueOf(before)));
  const isAnew = (pair: Pair): boolean => pair.before.kind === "number" && !isOneUnit(pair) && clashing.has(valueOf(pair.before));
  const anew = pairAnew(pairs.filter(isAnew));
  const start: Matching = {
    pairs: [...pairs.filter((pair) => !isAnew(pair)), ...anew.pairs],
    dropped: [...dropped, ...anew.dropped],
    added: [...added, ...anew.added],
  };
  // Twice for the same unit: an exchange may leave over the very 5 kW that a bare 5 had taken the place of.
  const alike = [factOf, factOf] as const;
  return [alike, alike, ...STEM_KEYS].reduce(withLeftOver, start);
};
