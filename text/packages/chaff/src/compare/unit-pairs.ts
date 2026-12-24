import type { Atom } from "./atom.ts";

// Which number with a unit may be a number whose unit was not read, in another form.

const isUnitless = (atom: Atom): boolean => atom.unitless === true;
/** A currency named after a number is said, although it was not read as the unit. */
const saysUnit = (atom: Atom): boolean => !isUnitless(atom) || atom.currency !== undefined;

const keyOf = (parts: readonly unknown[]): string => parts.map(String).join("\u0000");
const currencyKey = (atom: Atom, unitless: boolean): string => keyOf([atom.value, atom.currency, unitless]);
const writtenKey = (atom: Atom, unit: boolean): string => keyOf([atom.value, atom.bareValue, unit]);
const unitWord = (atom: Atom): string =>
  (isUnitless(atom) ? (atom.nextWord ?? "") : atom.key.slice((atom.value ?? "").length + 1)).normalize("NFKC").toLowerCase();
const wordKey = (atom: Atom, unitless: boolean, together: boolean): string => keyOf([atom.value, unitWord(atom), unitless, together]);

/** The key an atom waits under, and the keys under which its other form may wait. */
export type Pairing = { readonly own: (atom: Atom) => string | undefined; readonly others: (atom: Atom) => readonly string[] };

/**
 * known: the passes over numbers that say the same unit. The others leave a unit open. oneOpen: one of them says its unit. open: neither does.
 */
type Passes = Readonly<Record<"known" | "oneOpen" | "open", readonly Pairing[]>>;

/** Pairs by a key, but never two numbers known to count different things. */
const onlyAlike = ({ own, others }: Pairing): Passes => {
  const alike = (key: string, counted: string): string => keyOf([key, counted]);
  const known = (atom: Atom): string | undefined => {
    const key = own(atom);
    return key === undefined || atom.counted === undefined ? undefined : alike(key, atom.counted);
  };
  const isOpen = (atom: Atom): boolean => atom.counted === undefined;
  const ownOpen = (atom: Atom): string | undefined => (isOpen(atom) ? own(atom) : undefined);
  const othersOpen = (atom: Atom): readonly string[] => (isOpen(atom) ? others(atom) : []);
  return {
    known: [
      {
        own: known,
        others: (atom) => {
          const { counted } = atom;
          return counted === undefined ? [] : others(atom).map((key) => alike(key, counted));
        },
      },
    ],
    oneOpen: [
      { own: ownOpen, others: (atom) => (isOpen(atom) ? [] : others(atom)) },
      { own: (atom) => (isOpen(atom) ? undefined : own(atom)), others: othersOpen },
    ],
    open: [{ own: ownOpen, others: othersOpen }],
  };
};

/** 2 billion dollars and 2 billion US dollars: one currency, read as a unit on one side only. */
const byCurrency: Pairing = {
  own: (atom) => (atom.currency === undefined ? undefined : currencyKey(atom, isUnitless(atom))),
  others: (atom) => (atom.currency === undefined ? [] : [currencyKey(atom, !isUnitless(atom))]),
};

/** $5 and 5 dollars, 5% and 5 percent, 5 分 and 5 min: one unit of measure in two words. */
export const measureKey = (atom: Atom): string | undefined => (atom.isMeasured === true ? keyOf([atom.value, atom.counted]) : undefined);
const byMeasure: Pairing = {
  own: measureKey,
  others: (atom) => {
    const key = measureKey(atom);
    return key === undefined ? [] : [key];
  },
};

const isWhole = (atom: Atom): boolean => atom.isPutTogether !== true;

/**
 * A number one side wrote with a unit the language package read (30 ＧＢ) and the other wrote so the unit was not read
 * (30GB) is one number in another form. Both must be written with the same magnitude too: a unitless 2 million says nothing
 * of the 2,000,000 users elsewhere. Two different units (5 件, 5 人) stay a dropped and an added fact.
 */
const byWriting: Passes = onlyAlike({
  own: (atom) => (atom.kind === "number" && isWhole(atom) ? writtenKey(atom, saysUnit(atom)) : undefined),
  others: (atom) => (atom.kind === "number" && isWhole(atom) ? [writtenKey(atom, !saysUnit(atom))] : []),
});

/** 25000 of one key whose units were not read: 25000GB and 25000 are one, 25000GB and 25000世帯 are not. */
const isUnread = (atom: Atom): boolean => atom.kind === "number" && isUnitless(atom);
const byUnread: Passes = onlyAlike({
  own: (atom) => (isUnread(atom) ? atom.key : undefined),
  others: (atom) => (isUnread(atom) ? [atom.key] : []),
});

/**
 * The unit of a number put together, of several magnitudes (2万5千人) or at the opening of a range, was looked for and found.
 * Only a number with that unit written after it is another form of it: 2 to 3 min, not 2 to 3 shares.
 */
const byUnitWord: Passes = onlyAlike({
  own: (atom) => (atom.kind === "number" ? wordKey(atom, isUnitless(atom), !isWhole(atom)) : undefined),
  others: (atom) => {
    if (atom.kind !== "number") return [];
    return (isWhole(atom) ? [true] : [true, false]).map((together) => wordKey(atom, !isUnitless(atom), together));
  },
});

/** 5 min and 5 minutes: min may be the least amount, so it says no unit, but the two go together before 5 min takes the 5 of 5 mg. */
const sameWordKey = (atom: Atom): string | undefined => (atom.kind !== "number" || unitWord(atom) === "" ? undefined : keyOf([atom.value, unitWord(atom)]));
const bySameWord: Passes = onlyAlike({
  own: sameWordKey,
  others: (atom) => {
    const key = sameWordKey(atom);
    return key === undefined ? [] : [key];
  },
});

const BY_KEY: readonly Passes[] = [byUnread, byWriting, byUnitWord];

/** Every pass that has the unit from both sides goes before one that leaves it open, or 5 of "Dose (mg): 5" would take 5 min. */
export const PAIRINGS: readonly Pairing[] = [
  ...byUnread.known,
  byCurrency,
  ...byWriting.known,
  ...byUnitWord.known,
  byMeasure,
  ...bySameWord.known,
  ...bySameWord.open,
  ...bySameWord.oneOpen,
  ...BY_KEY.flatMap(({ oneOpen }) => oneOpen),
  ...BY_KEY.flatMap(({ open }) => open),
];
