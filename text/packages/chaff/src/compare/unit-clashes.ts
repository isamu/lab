import type { Atom } from "./atom.ts";

// 25000世帯 and 25000GB pair as two numbers whose units were not read. Here the word lists say that they are not one.

export type Clashes = { readonly dropped: readonly Atom[]; readonly added: readonly Atom[] };

type Side = { readonly known: Map<string, Atom[]>; open: number };
type Sides = { readonly before: Side; readonly after: Side };

const emptySide = (): Side => ({ known: new Map(), open: 0 });

const place = (side: Side, atom: Atom): void => {
  if (atom.counted === undefined) {
    side.open += 1;
    return;
  }
  const same = side.known.get(atom.counted);
  if (same === undefined) side.known.set(atom.counted, [atom]);
  else same.push(atom);
};

/** The atoms whose unit the other side has fewer of. */
const surplusOf = (own: Side, other: Side): readonly Atom[] => [...own.known].flatMap(([unit, atoms]) => atoms.slice(other.known.get(unit)?.length ?? 0));

/**
 * The numbers among those paired that no exchange of partners can pair without putting two known, different units together.
 * A number that says no known unit goes with any: in 「容量は5GB、定員は5」 the bare 5 may be the 5人 of the other document.
 */
export const unitClashes = (before: readonly Atom[], after: readonly Atom[]): Clashes => {
  const byValue = new Map<string, Sides>();
  const add = (side: keyof Sides) => (atom: Atom) => {
    if (atom.kind !== "number") return;
    const sides = byValue.get(atom.value ?? atom.key) ?? { before: emptySide(), after: emptySide() };
    byValue.set(atom.value ?? atom.key, sides);
    place(sides[side], atom);
  };
  before.forEach(add("before"));
  after.forEach(add("after"));
  const found = [...byValue.values()].map((sides) => {
    const [gone, come] = [surplusOf(sides.before, sides.after), surplusOf(sides.after, sides.before)];
    return { dropped: gone.slice(sides.after.open), added: come.slice(sides.before.open) };
  });
  return { dropped: found.flatMap(({ dropped }) => dropped), added: found.flatMap(({ added }) => added) };
};
