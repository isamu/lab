// An acronym the document explains without the "Name (ACR)" form. Pure.
import { numberedSeries } from "./acronym-series.ts";
import { escapeRegExp } from "../orthography.ts";

/**
 * "The VIX—a forward-looking measure of near-term stock market volatility—declined": an apposition between dashes right
 * after the acronym says what it is. It opens with an article and closes with a second dash, so a dash that only joins
 * two clauses ("the VIX—it fell") is not one.
 */
const DASH_GLOSS = /(?<![\p{L}\p{N}_&])(?<acronym>[A-Z][A-Z0-9&]{1,9})\s?[—–]\s?(?:an?|the)\s[^—–\n]{3,160}?[—–]/gu;

/**
 * 「デザイン部門であるKOEL」「安全規格であるISO」: a noun in kanji or katakana and である right before the acronym say what
 * it is, as the dash apposition does in English. After kana (〜のであるNTT) である closes a clause, not a noun.
 */
const DEARU_GLOSS = /(?<=[\p{Script=Han}\p{Script=Katakana}ー])である[ \t]?(?<acronym>[A-Z][A-Z0-9&]{1,9})(?![A-Za-z])/gu;

export const glossedAcronyms = (source: string): ReadonlySet<string> =>
  new Set([...source.matchAll(DASH_GLOSS), ...source.matchAll(DEARU_GLOSS)].flatMap((match) => match.groups?.["acronym"] ?? []));

/** Two letters are spelled by chance too often ("Data Protection" is not always DP). */
const MIN_SPELLED = 3;

/**
 * Two letters spelled across a small word by a whole name ("Member of the Senedd" → MS) are the name's own structure, not two
 * capitalised words side by side by chance.
 */
const MIN_JOINED = 2;

/** Small words a name holds without an initial: "Bureau of Labor Statistics". */
const JOINERS: ReadonlySet<string> = new Set(["of", "and", "the", "for", "on", "in", "to", "&"]);

/**
 * The acronym a heading spells out when the heading is a name and nothing else ("## Federal Open Market Committee" →
 * FOMC): every word but the small ones is capitalised and gives one letter. A heading that holds other words ("Select
 * Open Source Software Licence", "Mission One: Transformed public services") names something else, and gives none.
 */
const spelledBy = (heading: string): string | undefined => {
  const words = heading.split(/\s+/u).filter((word) => word !== "" && !JOINERS.has(word));
  const named = words.length >= MIN_SPELLED && words.every((word) => /^\p{Lu}\p{Ll}*$/u.test(word));
  return named ? words.map((word) => word.charAt(0)).join("") : undefined;
};

/** An acronym used in a section, two letters or more. */
const SECTION_ACRONYM = /(?<![\p{L}\p{N}_&])[A-Z]{2,10}(?![\p{L}\p{N}_&])/gu;
const HEADING_WORD = /[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu;
/** Marks that end a phrase of a heading: a colon, a comma, brackets, a dash between spaces. */
const PHRASE_BREAK = /[:;,!?()[\]（）「」、。：]|\s[-–—/]\s/u;

/** The phrases of a heading: split at its marks and at the words that join two phrases (European Union vs European Community). */
const phrasesOf = (heading: string, joiners: readonly string[]): string[] => {
  const joiner = joiners.length === 0 ? undefined : new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${joiners.map(escapeRegExp).join("|")})(?![\p{L}\p{N}])`, "iu");
  return heading.split(PHRASE_BREAK).flatMap((part) => (joiner === undefined ? [part] : part.split(joiner)));
};

/** The initials of a whole phrase, small words after its first skipped (Bureau of Labor Statistics → BLS). */
const initialsOf = (phrase: string): string =>
  (phrase.match(HEADING_WORD) ?? [])
    .filter((word, index) => index === 0 || !JOINERS.has(word))
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

type HeadedSection = { readonly heading: string; readonly sentences: readonly { readonly text: string }[] };

/**
 * Acronyms whose section heading pairs them with their name as two phrases ("### Real Time Information and RTI" above "under
 * RTI"): the heading is the entry the section is about, and it gives both. A heading with the name alone ("### Official
 * languages" above "rules on OL") does not tie the letters to it, and a run of words inside a longer phrase (Tech Talent
 * Strategy in "GSA Advances Tech Talent Strategy with …") gives letters by chance. joiners: the words that join two phrases.
 */
export const spelledInOwnHeading = (sections: readonly HeadedSection[], joiners: readonly string[] = []): ReadonlySet<string> =>
  new Set(
    sections.flatMap((section) => {
      const phrases = phrasesOf(section.heading, joiners).map((phrase) => phrase.trim());
      const spelled = new Set(phrases.map(initialsOf));
      return section.sentences
        .flatMap((sentence) => sentence.text.match(SECTION_ACRONYM) ?? [])
        .filter((acronym) => phrases.includes(acronym) && spelled.has(acronym));
    }),
  );

/**
 * Whether one of the headings spells out the acronym, or a phrase of the heading of a section that uses it does (see
 * spelledInOwnHeading). The headings are read once, however many acronyms are asked about.
 */
export const headingsSpellingOut = (
  headings: readonly string[],
  sections: readonly HeadedSection[] = [],
  joiners: readonly string[] = [],
): ((acronym: string) => boolean) => {
  const spelled = new Set(headings.flatMap((heading) => spelledBy(heading) ?? []));
  const ownHeading = spelledInOwnHeading(sections, joiners);
  return (acronym) => spelled.has(acronym.replaceAll(/[^A-Z]/gu, "")) || ownHeading.has(acronym);
};

/** The longest acronym read as spelled out in a sentence; a run of name words stops being followed past it. */
const MAX_SPELLED = 10;
/** A word that can be part of a name: a capital first, then letters, apostrophes, dots or hyphens (Nat'l, Comm'n, U.S.). */
const NAME_WORD = /^\p{Lu}[\p{L}'’.-]*$/u;
/** Marks before a word that are not part of it, and that open a new phrase: brackets and quotes. */
const OPENING_MARKS = /^[([“‘"']+/u;
const CLOSING_MARKS: ReadonlySet<string> = new Set(")]”’\"',.;:!?");

const withoutClosingMarks = (word: string): string => {
  const characters = [...word];
  return characters.slice(0, characters.findLastIndex((character) => !CLOSING_MARKS.has(character)) + 1).join("");
};
/** Punctuation after a word that ends the name it is in ("Administration,", "Mass.:"). The dot of an initialism (U.S.) does too. */
const NAME_BREAK = /[)\]”’",;:!?.]$/u;
/**
 * A bracket opened right after the name, or after more words of it, and still open at the acronym (Services (HHS and the
 * Department), Agency for Health (ARPA-H program), Agreement (hereinafter "SLA")): that is the bracketed expansion, which the
 * expansion reader decides, with its own conditions.
 */
const BRACKET_AFTER_NAME = /^[\s\p{L}'’.&-]*[(（][^)）]*$/u;
const SPELLED_ACRONYM = new RegExp(String.raw`(?<![\p{L}\p{N}_&])[A-Z]{${MIN_JOINED},${MAX_SPELLED}}(?![\p{L}\p{N}_&])`, "gu");

type SentenceWord = { readonly core: string; readonly end: number; readonly opens: boolean; readonly closes: boolean };

const sentenceWords = (sentence: string): SentenceWord[] =>
  [...sentence.matchAll(/\S+/gu)].map((match) => {
    const core = withoutClosingMarks(match[0].replace(OPENING_MARKS, ""));
    const leading = match[0].length - match[0].replace(OPENING_MARKS, "").length;
    return { core, end: match.index + leading + core.length, opens: leading > 0, closes: NAME_BREAK.test(match[0]) };
  });

/** Initials and where they end, for the runs of name words that start at `from`. Small words join a run, never open or close one. */
type Spelled = { readonly letters: string; readonly end: number };

/** A common noun in lower case that closes a name ("Social Security number" → SSN): it gives the last letter, and the run ends there. */
const CLOSING_NOUN = /^\p{Ll}+$/u;

/** The run closed by a common noun after its name words, when the name words give all but the last letter. */
const closedByNoun = (word: SentenceWord, letters: readonly string[]): Spelled[] =>
  CLOSING_NOUN.test(word.core) && !JOINERS.has(word.core) && letters.length >= MIN_SPELLED - 1
    ? [{ letters: [...letters, word.core.charAt(0).toUpperCase()].join(""), end: word.end }]
    : [];

/** A word past the run's start that is not a name word: a closing noun adds its run, and only a small word that closes nothing lets the run go on. */
const stopsAt = (word: SentenceWord, letters: readonly string[], runs: Spelled[]): boolean => {
  runs.push(...closedByNoun(word, letters));
  return !JOINERS.has(word.core) || word.closes;
};

/** Whether the run of name words ends at this word: the next word opens a bracket, or is neither a name word nor a small word. */
const endsRun = (word: SentenceWord, next: SentenceWord | undefined): boolean =>
  word.closes || next === undefined || next.opens || (!NAME_WORD.test(next.core) && !JOINERS.has(next.core));

/**
 * Three letters or more, or two joined across a small word by a whole name: the head of a longer one ("Government of Canada
 * Enterprise ARB") does not give GC.
 */
const isSpelled = (letters: readonly string[], joined: boolean, ended: boolean): boolean =>
  letters.length >= MIN_SPELLED || (joined && ended && letters.length >= MIN_JOINED);

// A loop that stops at the run's end: slicing the rest of the sentence for every word would be quadratic in a long one.
const runsFrom = (words: readonly SentenceWord[], from: number): Spelled[] => {
  const runs: Spelled[] = [];
  const letters: string[] = [];
  let joined = false;
  for (let index = from; index < words.length && letters.length < MAX_SPELLED; index += 1) {
    const word = words[index];
    if (word === undefined || (index > from && word.opens)) break;
    if (!NAME_WORD.test(word.core)) {
      if (index === from || stopsAt(word, letters, runs)) break;
      joined = true;
      continue;
    }
    letters.push(word.core.charAt(0));
    if (isSpelled(letters, joined, endsRun(word, words[index + 1]))) runs.push({ letters: letters.join(""), end: word.end });
    if (word.closes) break;
  }
  return runs;
};

/**
 * Acronyms whose name is written out earlier in the same passage, without brackets: a citation names the publisher and then
 * gives its short name ("U.S. Small Business Administration, … (Washington: SBA, August)", "(Nat'l Indian Gaming Comm'n May
 * 30, 2002) (NIGC Final Order)"), or a paragraph names the thing and then uses its short name ("your stolen Social Security
 * number … filed using your SSN"). Each passage is read alone: the caller passes sentences or paragraphs. The name must give
 * the acronym's letters word for word, and come before the acronym's first use: a name written out only after the reader has
 * met the acronym, or in another passage, does not explain it. Two letters count only when the name joins them across a small
 * word ("Member of the Senedd (Wales), just MS").
 */
export const spelledInSentence = (sentences: readonly string[]): ReadonlySet<string> => {
  const seen = new Set<string>();
  const spelledFirst = new Set<string>();
  sentences.forEach((sentence) => {
    const acronyms = [...sentence.matchAll(SPELLED_ACRONYM)].filter((match) => !seen.has(match[0]));
    if (acronyms.length === 0) return;
    const words = sentenceWords(sentence);
    const spelled = words.flatMap((_, index) => runsFrom(words, index));
    acronyms.forEach((match) => {
      if (seen.has(match[0])) return;
      seen.add(match[0]);
      const spelledBefore = (name: Spelled): boolean =>
        name.letters === match[0] && name.end <= match.index && !BRACKET_AFTER_NAME.test(sentence.slice(name.end, match.index));
      if (spelled.some(spelledBefore)) spelledFirst.add(match[0]);
    });
  });
  return spelledFirst;
};

/**
 * The letters every run of name words in the text spells, wherever it stands ("Technology Transformation Services" → TTS).
 * An acronym that heads a name (TTS Engineering) is the writer's own short form when the text writes out such a name, not
 * a brand the reader knows by its letters (SRI International).
 */
export const namesWrittenOut = (sentences: readonly string[]): ReadonlySet<string> =>
  new Set(
    sentences.flatMap((sentence) => {
      const words = sentenceWords(sentence);
      return words.flatMap((_, index) => runsFrom(words, index).flatMap((run) => (run.letters.length >= MIN_SPELLED ? [run.letters] : [])));
    }),
  );

/** An acronym, and the noun after it when it is used as a modifier ("IR plans"). */
const MODIFIER_ACRONYM = /(?<![\p{L}\p{N}_&])(?<acronym>[A-Z]{2,10})(?![\p{L}\p{N}_&])(?:\s+(?<noun>\p{Ll}+))?/gu;

/** A noun without its plural ending: "plans" and "plan" are one noun. */
const singularOf = (word: string): string => word.toLowerCase().replace(/(?:es|s)$/u, "");

/** Whether the words before index, ending with the noun, spell the acronym in lower case ("incident response plan" → IR plan). */
const spellsBeforeNoun = (words: readonly string[], index: number, acronym: string, noun: string): boolean => {
  const name = words.slice(index - acronym.length, index);
  return (
    name.length === acronym.length &&
    name.every((word) => /^\p{Ll}+$/u.test(word)) &&
    name.map((word) => word.charAt(0)).join("") === acronym.toLowerCase() &&
    singularOf(words[index] ?? "") === singularOf(noun)
  );
};

/**
 * Acronyms written out in lower case earlier in the same sentence, before the same noun ("Have an incident response plan
 * and use it: … exercise IR plans"). The repeated noun ties the two: two letters alone are spelled by chance too often.
 */
export const spelledBeforeSameNoun = (sentences: readonly string[]): ReadonlySet<string> => {
  const seen = new Set<string>();
  const spelled = new Set<string>();
  sentences.forEach((sentence) => {
    [...sentence.matchAll(MODIFIER_ACRONYM)].forEach((match) => {
      const acronym = match.groups?.["acronym"] ?? "";
      const noun = match.groups?.["noun"];
      if (seen.has(acronym)) return;
      seen.add(acronym);
      if (noun === undefined) return;
      const words = sentenceWords(sentence.slice(0, match.index)).map((word) => word.core);
      if (words.some((_, index) => spellsBeforeNoun(words, index, acronym, noun))) spelled.add(acronym);
    });
  });
  return spelled;
};

type PassageSentence = { readonly text: string; readonly span: { readonly start: number } };

/**
 * The sentences joined into passages: the sentences of one paragraph make one passage, and a sentence outside every paragraph
 * (a list item, a table cell) is a passage alone. paragraphOf: the paragraph a sentence starting there belongs to.
 */
const passagesOf = (sentences: readonly PassageSentence[], paragraphOf: (start: number) => number | undefined): string[] => {
  const passages: string[][] = [];
  const opened = new Map<number, string[]>();
  sentences.forEach((sentence) => {
    const paragraph = paragraphOf(sentence.span.start);
    const passage = paragraph === undefined ? undefined : opened.get(paragraph);
    if (passage !== undefined) {
      passage.push(sentence.text);
      return;
    }
    const fresh = [sentence.text];
    passages.push(fresh);
    if (paragraph !== undefined) opened.set(paragraph, fresh);
  });
  return passages.map((passage) => passage.join(" "));
};

type PassageParagraph = { readonly sentences: readonly { readonly span: { readonly start: number } }[] };

/** The texts of the passages: each paragraph's sentences joined, and every other sentence alone. */
export const paragraphPassages = (sentences: readonly PassageSentence[], paragraphs: readonly PassageParagraph[]): string[] => {
  const paragraphAt = new Map(paragraphs.flatMap((paragraph, index) => paragraph.sentences.map((sentence): [number, number] => [sentence.span.start, index])));
  return passagesOf(sentences, (start) => paragraphAt.get(start));
};

/**
 * The acronyms the text explains without brackets: glossed between dashes, named earlier in the paragraph, named in lower case
 * earlier in the sentence before the same noun, or a series cited by number.
 */
export const explainedInText = (body: string, sentences: readonly PassageSentence[], paragraphs: readonly PassageParagraph[]): ReadonlySet<string> => {
  const texts = sentences.map((sentence) => sentence.text);
  const passages = paragraphPassages(sentences, paragraphs);
  return new Set([...glossedAcronyms(body), ...spelledInSentence(passages), ...spelledBeforeSameNoun(texts), ...numberedSeries(body)]);
};
