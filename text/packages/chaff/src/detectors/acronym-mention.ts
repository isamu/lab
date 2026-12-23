// Acronyms a passage about abbreviations spells out in words (the abbreviation DOB … spell out the field to date of birth),
// and the other capitalisations of an acronym that a text writes (TCoP beside TCOP). Pure; the mention words come from the
// abbreviation-mention lexicon.
import { escapeRegExp } from "../orthography.ts";

const ACRONYM = /(?<![\p{L}\p{N}])[A-Z][A-Z&-]*[A-Z](?![\p{L}\p{N}])/gu;
/** A word of two letters or more: the letters of a dotted form (B.B.C.) spell nothing out. */
const LATIN_WORD = /[A-Za-z]{2,}/gu;
const CAPITAL = /\p{Lu}/gu;
/** A capitalisation of an acronym keeps at least this many capitals (TCoP); fewer is a word (Tcop). */
const MIN_CAPITALS = 2;

export const mentionsAbbreviation = (sentence: string, mentions: readonly string[]): boolean => {
  const lowered = sentence.toLowerCase();
  return mentions.some((mention) => lowered.includes(mention.toLowerCase()));
};

/** A word with its hyphened parts (medium-sized), which gives one letter in "small and medium-sized enterprises" → SME. */
const COMPOUND_WORD = /[A-Za-z]{2,}(?:-[A-Za-z]+)*/gu;
/** Small words a name writes in lower case: "small and medium-sized enterprises" skips them, "date of birth" (DOB) keeps them. */
export const JOINERS: ReadonlySet<string> = new Set(["of", "and", "the", "for", "on", "in", "to"]);

const initialsRunFrom = (words: readonly string[], letters: string): boolean =>
  words.some(
    (_, start) =>
      words
        .slice(start, start + letters.length)
        .map((word) => word.charAt(0).toLowerCase())
        .join("") === letters,
  );

/**
 * Whether some run of consecutive words, other than the acronym itself, has the acronym's letters as its initials: every
 * word giving one, or the small words skipped, a hyphened word read as one or as its parts.
 */
const spellsOutInWords = (passage: string, acronym: string): boolean => {
  const letters = acronym.replaceAll(/[&-]/gu, "").toLowerCase();
  const bare = acronym.replaceAll(/[&-]/gu, "");
  const wordLists = [passage.match(LATIN_WORD) ?? [], passage.match(COMPOUND_WORD) ?? []].map((words) => words.filter((word) => word !== bare));
  return wordLists.some(
    (words) =>
      initialsRunFrom(words, letters) ||
      initialsRunFrom(
        words.filter((word) => !JOINERS.has(word.toLowerCase())),
        letters,
      ),
  );
};

/** The acronyms that a passage naming an abbreviation also writes out in full. The caller passes sentences or paragraphs. */
export const spelledOutAcronyms = (passages: readonly string[], mentions: readonly string[]): Set<string> =>
  new Set(
    passages
      .filter((passage) => mentionsAbbreviation(passage, mentions))
      .flatMap((passage) => (passage.match(ACRONYM) ?? []).filter((acronym) => spellsOutInWords(passage, acronym))),
  );

/** Capitals and a plural s (CRs): the plural of a shorter acronym (CR), not the longer one (CRS) set in other capitals. */
const PLURAL_OF_CAPITALS = /^\p{Lu}+s$/u;

/** The other ways the text capitalises an acronym (TCoP for TCOP, TCOP for TCoP), each with two capitals or more. */
export const caseVariantsIn = (text: string, acronym: string): string[] => {
  const written = new RegExp(String.raw`(?<![\p{L}\p{N}])${escapeRegExp(acronym)}(?![\p{L}\p{N}])`, "giu");
  const variants = [...text.matchAll(written)].map((match) => match[0]);
  return [...new Set(variants)].filter(
    (variant) => variant !== acronym && (variant.match(CAPITAL) ?? []).length >= MIN_CAPITALS && !PLURAL_OF_CAPITALS.test(variant),
  );
};

/** A name in capitals that the text also writes as a word is that word set in capitals; short capitals (IT, It) are left alone. */
const MIN_WORD_LETTERS = 4;
/** Before a word inside a sentence: a lower-case word, a number, a comma or a slash, not a sentence's or a line's start (Its, It). */
const INSIDE_SENTENCE = /(?:[\p{Ll}\p{N},;&)][ \t]+|[/(][ \t]*)$/u;
const LOOK_BEHIND = 4;

/**
 * Whether the text writes the acronym's letters as a word with only its first letter a capital, inside a sentence (AIRBNB
 * beside "a hotel / Airbnb"). The capitals are then the name written loud, not an acronym with an expansion.
 */
export const writtenAsWordIn = (text: string, acronym: string): boolean => {
  if (!/^\p{Lu}+$/u.test(acronym) || Array.from(acronym).length < MIN_WORD_LETTERS) return false;
  const word = `${acronym.slice(0, 1)}${acronym.slice(1).toLowerCase()}`;
  const written = new RegExp(String.raw`(?<![\p{L}\p{N}])${escapeRegExp(word)}(?![\p{L}\p{N}])`, "gu");
  return [...text.matchAll(written)].some((match) => INSIDE_SENTENCE.test(text.slice(Math.max(0, match.index - LOOK_BEHIND), match.index)));
};

/** A name made of capitalised pieces (QiFi, MiQiFi), with no two capitals side by side. */
const CAMEL_NAME = /^(?:\p{Lu}\p{Ll}+){2,}$/u;

const writingsOf = (text: string, word: string, flags: string): string[] =>
  [...text.matchAll(new RegExp(String.raw`(?<![\p{L}\p{N}])${escapeRegExp(word)}(?![\p{L}\p{N}])`, flags))].map((match) => match[0]);

/**
 * Whether the text spells the capitals as a name of capitalised pieces (QiFi for QIFI) more often than in capitals: the mixed
 * spelling is the name's own, and the capitals only set it loud. As often or less (SdCode once beside SDCODE once) may be an
 * acronym's own way to capitalise.
 */
export const writtenAsCamelNameIn = (text: string, acronym: string): boolean => {
  if (!/^\p{Lu}+$/u.test(acronym) || Array.from(acronym).length < MIN_WORD_LETTERS) return false;
  const camel = writingsOf(text, acronym, "giu").filter((written) => CAMEL_NAME.test(written));
  return camel.length > writingsOf(text, acronym, "gu").length;
};

/** Capitals joined by hyphens, each part two letters or more (ON-CALL); a lone word (SAFE) may be an acronym that is also a word. */
const HYPHENED_CAPITALS = /^[A-Z]{2,}(?:-[A-Z]{2,})+$/u;

/**
 * Whether the text writes the hyphened capitals as the same word in lower case inside a sentence (STAND-BY beside "on a stand-by
 * basis"). The capitals are then the word written loud, with nothing to expand.
 */
export const writtenInLowerCaseIn = (text: string, acronym: string): boolean => {
  if (!HYPHENED_CAPITALS.test(acronym)) return false;
  const written = new RegExp(String.raw`(?<![\p{L}\p{N}-])${escapeRegExp(acronym.toLowerCase())}(?![\p{L}\p{N}-])`, "gu");
  return [...text.matchAll(written)].some((match) => INSIDE_SENTENCE.test(text.slice(Math.max(0, match.index - LOOK_BEHIND), match.index)));
};

/**
 * Whether the text also writes the capitals as one capital and a capitalised word (QBerth for QBERTH): a product's name, whose
 * capitals only set it loud. Two letters before the word, or capitals inside it (SdCode, TCoP), may be an acronym's own.
 */
export const writtenAsLetterAndWordIn = (text: string, acronym: string): boolean => {
  if (!/^\p{Lu}+$/u.test(acronym) || Array.from(acronym).length < MIN_WORD_LETTERS + 1) return false;
  const name = `${acronym.slice(0, 2)}${acronym.slice(2).toLowerCase()}`;
  return new RegExp(String.raw`(?<![\p{L}\p{N}])${escapeRegExp(name)}(?![\p{L}\p{N}])`, "u").test(text);
};
