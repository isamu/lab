import type { Lexicon } from "../plugin.ts";
import type { Atom } from "./atom.ts";
import { groupsOf } from "./number-currency.ts";
import { matchAt } from "./number-pattern.ts";

// What a number counts, as far as a word list knows the word: 25000GB counts data, 25000世帯 parties.

/** One name for what a word counts, and how much of the word says it: the 世帯 of 世帯です. */
export type CountedUnit = { readonly name: string; readonly length: number };

export type UnitWords = {
  /** min, minutes or the least amount. */
  readonly limits: Lexicon;
  /** Units of time, beside those with an abbreviation. */
  readonly durations: Lexicon;
  /** Symbols and counters (GB, 世帯). */
  readonly units: Lexicon;
  /** The full names of the symbols (kilometers); group is the symbol. */
  readonly names: Lexicon;
  /** min for minutes. */
  readonly abbreviations: Lexicon;
  readonly currencies: Lexicon;
  /** キロ alone, which may be km or kg. */
  readonly prefixes: Lexicon;
  /** Units with a shorter word for them (km, 年間); group is that word (キロ, 年). */
  readonly shortWords: Lexicon;
  /** 人数 and 世帯数 start like a unit and are none. */
  readonly compounds: Lexicon;
};

const LATIN = /^[A-Za-z]/u;
/** 分 and 秒 start too many other words (分野) to be read off the start of one. */
const SHORTEST_NAME = 2;
const spelled = (word: string): string => word.normalize("NFKC").toLowerCase();

/** The unit an abbreviation stands for. MIN and Min are min; a single letter says another unit in capitals. */
export const abbreviationReader = (abbreviations: Lexicon): ((word: string) => string | undefined) => {
  const written = groupsOf(abbreviations);
  const inAnyCase = new Map(abbreviations.filter((entry) => entry.pattern.length > 1).map((entry) => [spelled(entry.pattern), entry.group] as const));
  return (word) => written.get(word.normalize("NFKC")) ?? inAnyCase.get(spelled(word));
};

const NEXT_LETTERS = /[ \t\u3000]?([A-Za-zＡ-Ｚａ-ｚ]+|\p{L}+)/uy;
/** The word at a place of the text, an abbreviation as the unit it is short for. */
export const nextWordReader = (text: string, abbreviations: Lexicon): ((offset: number) => string) => {
  const abbreviated = abbreviationReader(abbreviations);
  return (offset) => {
    const word = matchAt(NEXT_LETTERS, text, offset)?.[1] ?? "";
    return abbreviated(word) ?? word;
  };
};

/** The unit a word is, or that a word of a language without spaces starts with (世帯です). */
export const countedUnitReader = ({ units, names, abbreviations, compounds }: UnitWords): ((word: string) => CountedUnit | undefined) => {
  const entries = [...units, ...names].map((entry) => [spelled(entry.pattern), spelled(entry.group ?? entry.pattern)] as const);
  const known = new Map([...abbreviations.flatMap(({ group }) => (group === undefined ? [] : [[group, group] as const])), ...entries]);
  const shortened = abbreviationReader(abbreviations);
  const starts = [...units, ...names.filter((entry) => entry.pattern.length >= SHORTEST_NAME)]
    .map((entry) => spelled(entry.pattern))
    .filter((name) => !LATIN.test(name))
    .toSorted((left, right) => right.length - left.length);
  const isCompound = (own: string): boolean => compounds.some((entry) => own.startsWith(spelled(entry.pattern)));
  /** ｷﾞｶﾞ takes more characters than the ギガ it is compared as. */
  const lengthIn = (word: string, name: string): number =>
    Array.from({ length: name.length + 1 }, (_, more) => name.length + more).find((length) => spelled(word.slice(0, length)) === name) ?? name.length;
  return (word) => {
    const own = spelled(word);
    const full = shortened(word);
    const whole = full === undefined ? known.get(own) : (known.get(full) ?? full);
    if (whole !== undefined) return { name: whole, length: word.length };
    const start = LATIN.test(own) || isCompound(own) ? undefined : starts.find((name) => own.startsWith(name));
    const name = start === undefined ? undefined : known.get(start);
    return start === undefined || name === undefined ? undefined : { name, length: lengthIn(word, start) };
  };
};

/**
 * The atom of a number with what it counts, where that is known. A unit the structure reader took counts itself, so that 5
 * hours is never the other form of 5 mg.
 */
export const withCountedUnit = (words: UnitWords): ((atom: Atom) => Atom) => {
  const unitAt = countedUnitReader(words);
  const currencies = groupsOf(words.currencies);
  const abbreviated = words.abbreviations.flatMap(({ group }) => unitAt(group ?? "")?.name ?? []);
  const durations = new Set([...abbreviated, ...words.durations.map(({ pattern }) => unitAt(pattern)?.name ?? pattern)]);
  const measures = new Set([...words.names.map((entry) => spelled(entry.group ?? entry.pattern)), ...abbreviated, ...currencies.values()]);
  const prefixes = new Set(words.prefixes.map((entry) => entry.pattern));
  const shortWords = new Map(words.shortWords.map((entry) => [spelled(entry.pattern), entry.group] as const));
  const compounds = new Set(words.compounds.map((entry) => entry.pattern));
  const limits = new Map(words.limits.flatMap(({ pattern, group }) => [[pattern, pattern] as const, [group ?? pattern, pattern] as const]));
  const shortNames = new Set(shortWords.values());
  const unitOf = (unit: string): string | undefined => {
    if (prefixes.has(unit)) return undefined;
    if (compounds.has(unit)) return unit;
    const found = unitAt(unit);
    return currencies.get(unit) ?? (found?.length === unit.length ? found.name : undefined);
  };
  /** 5キロ, and 5 min, which may be the least amount. */
  const uncounted = (atom: Atom, unit: string): Atom => {
    if (prefixes.has(unit)) return { ...atom, shortWord: unit };
    const mayCount = limits.get(atom.nextWord ?? "");
    return mayCount === undefined ? atom : { ...atom, mayCount };
  };
  return (atom) => {
    if (atom.kind !== "number") return atom;
    const unit = atom.unitless === true ? "" : atom.key.slice((atom.value ?? "").length + 1);
    // 5世 of a 世帯 that wraps: the word list knows the whole word.
    const counted = atom.currency ?? unitOf(unit) ?? atom.counted ?? (unit === "" || prefixes.has(unit) ? undefined : spelled(unit));
    if (counted === undefined) return uncounted(atom, unit);
    const shortWord = shortWords.get(counted) ?? (shortNames.has(counted) ? counted : undefined);
    const known = { ...(measures.has(counted) ? { isMeasured: true } : {}), ...(durations.has(counted) ? { isDuration: true } : {}) };
    return { ...atom, counted, ...known, ...(shortWord === undefined ? {} : { shortWord }) };
  };
};
