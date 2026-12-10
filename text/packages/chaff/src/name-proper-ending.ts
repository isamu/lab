// name-variant: a name of capitalised words, written two times or more, written once with one word's ending changed
// ("Elmbrook Water Utilities" once beside "Elmbrook Water Utility", "Hollybrooke Residences" beside "Hollybrook Residences").
// No company form word (Inc, Ltd) marks these as names, so a coined word in the name, one the dictionary does not know
// (Elmbrook), stands for it. Read from the capitals, not from the tagger, which may cut a name at a word it reads as a verb. Pure.
import { isEndingApart, isPluralOf } from "./company-name-ending.ts";

export type EndingSlip = { readonly offset: number; readonly surface: string; readonly usual: string };

/**
 * isCoined says whether a word (lower-cased) is one the dictionary does not know: a coined word that marks the run as a
 * name. places are the words a name of a place or a building ends in (Residences, Hall), as written. ordinary are the
 * words (lower-cased) the tagger reads in a name as ordinary words (Water, Rental), not as name words (Margaret, Fuller).
 */
export type NameWords = {
  readonly isCoined: (word: string) => boolean;
  readonly places: ReadonlySet<string>;
  readonly ordinary: ReadonlySet<string>;
};

/**
 * A plural or singular last word is read only in names of three words or more: in a two-word name (Salesforce Report,
 * Salesforce Reports) the plural is as often a second thing the document names.
 */
const MIN_PLURAL_NAME_WORDS = 3;
const MIN_NAME_WORDS = 2;
const RUN = /(?<![\p{L}\p{N}'’-])\p{Lu}[\p{L}'’]*(?:[ \t]+\p{Lu}[\p{L}'’]*)+(?![\p{L}\p{N}'’-])/gu;

type Window = { readonly offset: number; readonly words: readonly string[] };

const windowsOf = (offset: number, placed: readonly { readonly word: string; readonly at: number }[]): Window[] =>
  placed.flatMap(({ at }, start) =>
    placed.flatMap((_word, last) =>
      last + 1 - start >= MIN_NAME_WORDS ? [{ offset: offset + at, words: placed.slice(start, last + 1).map(({ word }) => word) }] : [],
    ),
  );

/** Every run of two capitalised words or more, and every part of it of two words or more. */
const windowsIn = (text: string): Window[] =>
  [...text.matchAll(RUN)].flatMap((found) =>
    windowsOf(
      found.index,
      [...found[0].matchAll(/\S+/gu)].map((word) => ({ word: word[0], at: word.index })),
    ),
  );

/** The one word two names of the same length differ in, lower-cased, and whether it is the last. */
const differingWord = (
  words: readonly string[],
  usual: readonly string[],
): { readonly pair: readonly [string, string]; readonly last: boolean } | undefined => {
  if (words.length !== usual.length) return undefined;
  const differing = words.flatMap((word, index) => (word === usual[index] ? [] : [index]));
  const [at] = differing;
  if (differing.length !== 1 || at === undefined) return undefined;
  return { pair: [(words[at] ?? "").toLowerCase(), (usual[at] ?? "").toLowerCase()], last: at === words.length - 1 };
};

/**
 * Whether a name is a coined word, ordinary words and a dictionary word last (Elmbrook Water Utility, Oakfield Home
 * Furnishings), the shape of a business's or a body's name. A person's name has a second name word (Margaret Fuller Slack),
 * and its plural is the people like that person. The tagger tells the ordinary words; it may not know the last one.
 */
const isBusinessNameShape = (usual: readonly string[], { isCoined, ordinary }: NameWords): boolean => {
  const [first, ...rest] = usual.map((word) => word.toLowerCase());
  const last = rest.at(-1);
  return first !== undefined && last !== undefined && isCoined(first) && !isCoined(last) && rest.slice(0, -1).every((word) => ordinary.has(word));
};

/**
 * Whether words is usual with one word's ending changed: the last word's plural or singular in a name of three words or
 * more, or a long coined word's last two letters or fewer (Hollybrook, Hollybrooke) in the name of a place. Two dictionary
 * words that differ in their ending (Industries, Industrial) are two words, and so is a plural elsewhere (the Miss
 * Havishams, a family). In a person's name the end of a given name tells two people apart (Christian, Christiane).
 */
const isEndingSlipOf = (words: readonly string[], usual: readonly string[], nameWords: NameWords): boolean => {
  const { isCoined, places } = nameWords;
  const differing = differingWord(words, usual);
  if (differing === undefined) return false;
  const [word, other] = differing.pair;
  const isPlural = isPluralOf(word, other) || isPluralOf(other, word);
  if (isPlural) return differing.last && words.length >= MIN_PLURAL_NAME_WORDS && isBusinessNameShape(usual, nameWords);
  return places.has(usual.at(-1) ?? "") && (isCoined(word) || isCoined(other)) && isEndingApart(word, other);
};

/** A word written as a name (Elmbrook), not in capitals (REU): an acronym does not make a run of words a name. */
const NAME_WORD = /^\p{Lu}\p{Ll}+$/u;

const isCoinedName =
  (isCoined: NameWords["isCoined"]) =>
  (word: string): boolean =>
    NAME_WORD.test(word) && isCoined(word.toLowerCase());

const keyOf = (words: readonly string[]): string => words.join(" ");

/**
 * Names written once that are a name written two times or more, with a coined word in it, with one word's ending changed.
 * The longest slipped part of a run is kept; a shorter one inside it is not reported again.
 */
export const properEndingSlipsIn = (text: string, nameWords: NameWords): EndingSlip[] => {
  const windows = windowsIn(text);
  const counts = new Map<string, number>();
  windows.forEach((window) => counts.set(keyOf(window.words), (counts.get(keyOf(window.words)) ?? 0) + 1));
  const repeated = [...counts].flatMap(([key, count]) => (count >= 2 ? [key.split(" ")] : [])).filter((words) => words.some(isCoinedName(nameWords.isCoined)));
  const slips = windows.flatMap((window): EndingSlip[] => {
    if (counts.get(keyOf(window.words)) !== 1) return [];
    const usual = repeated.find((words) => isEndingSlipOf(window.words, words, nameWords));
    return usual === undefined ? [] : [{ offset: window.offset, surface: keyOf(window.words), usual: keyOf(usual) }];
  });
  const longest = slips.toSorted((left, right) => right.surface.length - left.surface.length);
  return longest
    .filter(
      (slip, index) =>
        !longest.slice(0, index).some((other) => other.offset < slip.offset + slip.surface.length && slip.offset < other.offset + other.surface.length),
    )
    .toSorted((left, right) => left.offset - right.offset);
};
