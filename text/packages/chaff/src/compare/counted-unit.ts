import type { Lexicon } from "../plugin.ts";
import type { Atom } from "./atom.ts";

// What a number counts, as far as a word list knows the word: 25000GB counts data, 25000世帯 parties.

const LATIN = /^[A-Za-z]/u;
const spelled = (word: string): string => word.normalize("NFKC").toLowerCase();

/** One name for each unit of the lists that a word is, or that a word of a language without spaces starts with (世帯です). */
export const countedUnitReader = (units: Lexicon): ((word: string) => string | undefined) => {
  const names = new Map(units.map((entry) => [spelled(entry.pattern), spelled(entry.group ?? entry.pattern)] as const));
  const starts = [...names.keys()].filter((name) => !LATIN.test(name)).toSorted((left, right) => right.length - left.length);
  return (word) => {
    const own = spelled(word);
    const start = LATIN.test(own) ? undefined : starts.find((name) => own.startsWith(name));
    return names.get(own) ?? (start === undefined ? undefined : names.get(start));
  };
};

const unitWordOf = (atom: Atom): string => (atom.unitless === true ? (atom.nextWord ?? "") : atom.key.slice((atom.value ?? "").length + 1));

/** The atom of a number with what it counts, where that is known. */
export const withCountedUnit =
  (nameOf: (word: string) => string | undefined) =>
  (atom: Atom): Atom => {
    const counted = atom.kind === "number" ? (atom.currency ?? nameOf(unitWordOf(atom))) : undefined;
    return counted === undefined ? atom : { ...atom, counted };
  };
