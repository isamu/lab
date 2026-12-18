// Letters the text explains in a bracket that holds more than the letters, or beside a slash. The name stands right before:
//
//   harbour tide model 2 (HTM 2), berth allocation plan (nw BAP)   a number after the letters, or a short word before them
//   deferred berth unit (each, an “Adjusted DBU”)                   a short name a contract defines, ending in the letters
//   Contract Register for Lerwick Pilots (LCR, set out in …)        the letters in another order than the name, and a comma
//   Pier Maintenance System/Harbour Asset Register (PMS/HAR)        two names and their letters, paired across a slash
//
// The name must spell the letters, so a list in a bracket (the forms (QPV, handbook)) explains nothing. Pure.
import { abbreviates, namesAcronym } from "./acronym-expansion.ts";

/** Two letters are spelled by lower-case words by chance too often. */
const MIN_LETTERS = 3;
const LETTERS = "[A-Z]{2,8}";
const EDGE = String.raw`(?![\p{L}\p{N}_&])`;

/**
 * What may stand with the letters: a prefix of one or two letters (nw BAP), a capitalised word, or the words and the quote
 * that open a defined name of more than the letters (each, an “Adjusted DBU”). Quoted letters alone (hereinafter "QPV") are a
 * definition, read with the language's definition words, and a longer word alone (see QPV) sends the reader elsewhere.
 */
const LEAD = String.raw`(?:(?:\p{Ll}{1,12},? ){0,3}["“](?=\p{Lu}\p{Ll})|\p{Ll}{1,2} )?(?:\p{Lu}\p{Ll}{1,20} ){0,2}`;
const NUMBER = String.raw`(?: ?(?<number>\d{1,3})| (?<kind>[A-Z]{2,3})\d{1,2})?`;
const HELD = new RegExp(String.raw` \(${LEAD}(?<letters>${LETTERS})${NUMBER}["”]?\)`, "gu");

/** How much text before a bracket holds the name. */
const NAME_REACH = 120;
const WORD = /[\p{L}\p{N}]+/gu;

const initialsOf = (text: string): string => (text.match(WORD) ?? []).map((word) => word.charAt(0).toUpperCase()).join("");

/** The text without the number the bracket repeats (model 2 (HTM 2)). Another number (Model 2031 (HTM 31)) stays, and ends no name. */
const withoutNumber = (text: string, number: string): string => (number !== "" && text.endsWith(` ${number}`) ? text.slice(0, -number.length - 1) : text);

/** The words right before the bracket give the letters one by one; a model's kind (functional) may follow them. */
const spelledBefore = (text: string, letters: string, hasKind: boolean): boolean => {
  const initials = initialsOf(text);
  return initials.endsWith(letters) || (hasKind && initials.slice(0, -1).endsWith(letters));
};

const heldAcronyms = (body: string): string[] =>
  [...body.matchAll(HELD)].flatMap((match) => {
    const letters = match.groups?.["letters"] ?? "";
    const kind = match.groups?.["kind"] ?? "";
    const all = `${letters}${kind}`;
    const before = withoutNumber(body.slice(Math.max(0, match.index - NAME_REACH), match.index), match.groups?.["number"] ?? "");
    return all.length >= MIN_LETTERS && spelledBefore(before, all, kind !== "") ? [letters, kind].filter((word) => word !== "") : [];
  });

/** Capitalised words, small words between them, right before a bracket that opens with letters and goes on after a comma. */
const NAME = String.raw`\p{Lu}[\p{L}'’-]{0,40}[®™]?(?: (?:\p{Ll}{1,3} )?\p{Lu}[\p{L}'’-]{0,40}[®™]?){0,7}`;
const GOES_ON = new RegExp(String.raw`(?<![\p{L}\p{N}])(?<name>${NAME}) \((?<letters>[A-Z]{${String(MIN_LETTERS)},8}), [^()]{1,200}\)`, "gu");

/** Each letter is the initial of a capitalised word of its own. */
const holdsInitials = (name: string, letters: string): boolean => {
  const initials = [...name].filter((character, index) => /\p{Lu}/u.test(character) && (index === 0 || name.charAt(index - 1) === " "));
  return [...letters].every((letter) => letters.split(letter).length <= initials.filter((initial) => initial === letter).length + 1);
};

const goesOnAcronyms = (body: string): string[] =>
  [...body.matchAll(GOES_ON)].flatMap((match) => {
    const name = match.groups?.["name"] ?? "";
    const letters = match.groups?.["letters"] ?? "";
    return holdsInitials(name, letters) || abbreviates(name, letters) ? [letters] : [];
  });

const SIDE = String.raw`\p{Lu}[^/()\n.;:]{2,80}`;
const PAIR = String.raw`(?<first>${LETTERS})/(?<second>${LETTERS})`;
const NAMES_THEN_PAIR = new RegExp(String.raw`(?<before>${SIDE})/(?<after>${SIDE}) \(${PAIR}\)`, "gu");
const PAIR_THEN_NAMES = new RegExp(String.raw`(?<![\p{L}\p{N}/])${PAIR} \((?<before>${SIDE})/(?<after>${SIDE})\)`, "gu");
const NAME_SLASH_LETTERS = new RegExp(String.raw`(?<name>(?:\p{Lu}\p{Ll}{1,20} ){1,5}\p{Lu}\p{Ll}{1,20})/(?<letters>${LETTERS})${EDGE}`, "gu");

const CAPITALISED = /(?<![\p{L}\p{N}])\p{Lu}(?=\p{L})/gu;
const capitalInitials = (name: string): string => (name.match(CAPITALISED) ?? []).join("");

const pairedAcronyms = (body: string): string[] =>
  [NAMES_THEN_PAIR, PAIR_THEN_NAMES].flatMap((form) =>
    [...body.matchAll(form)].flatMap((match) => {
      const { before = "", after = "", first = "", second = "" } = match.groups ?? {};
      return capitalInitials(before).endsWith(first) && capitalInitials(after) === second ? [first, second] : [];
    }),
  );

const slashAcronyms = (body: string): string[] =>
  [...body.matchAll(NAME_SLASH_LETTERS)].flatMap((match) => {
    const letters = match.groups?.["letters"] ?? "";
    const words = (match.groups?.["name"] ?? "").split(" ").slice(-letters.length).join(" ");
    return namesAcronym(words, letters) ? [letters] : [];
  });

/** The letters the text explains in one of these forms. The body has its spaces folded to one. */
export const bracketFormAcronyms = (body: string): ReadonlySet<string> =>
  new Set([heldAcronyms, goesOnAcronyms, pairedAcronyms, slashAcronyms].flatMap((read) => read(body)));
