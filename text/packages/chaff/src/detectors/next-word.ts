import type { Detector, Finding, Lexicon, Sentence, Token } from "../plugin.ts";
import { densityFindings } from "./ai-phrasing.ts";
import { entryEndsAt } from "./lexicon-match.ts";
import { initialismHead, isLoneLetter, isSaidEitherWay } from "./letter-read-word.ts";
import { writesAnBeforeH } from "../article-h-style.ts";

/**
 * The word kinds an article can stand before. A conjunction, a preposition or a verb after "a" is the letter a ("option A
 * or B", "a is the length").
 */
const CONTENT = new Set(["NOUN", "PROPN", "ADJ", "ADV", "NUM"]);

const LETTER_START = /^\p{L}/u;
const HAS_LOWER = /\p{Ll}/u;
/** A lower-case letter before capitals (mRNA, pH is not): the first letter is said by its name. */
const LETTER_BEFORE_CAPITALS = /^\p{Ll}\p{Lu}{2}/u;

/** Two tokens with nothing but whitespace between them in the source. Code and markup are hidden from the tokens. */
const adjacent = (source: string, left: Token, right: Token): boolean => source.slice(left.span.end, right.span.start).trim() === "";

/** A letter or digit right before "a" makes it part of a word or a section number (15 U.S.C. § 78a et seq.), not an article. */
const GLUED_BEFORE = /[\p{L}\p{N}]$/u;

/** Initials joined by a slash (N/I, N/A): they may be read as the words they shorten, so either article fits. */
const SLASH_JOINED = /^\/\p{Lu}/u;
const ONE_CAPITAL = /^\p{Lu}$/u;

const isGlued = (source: string, article: Token): boolean => GLUED_BEFORE.test(source.slice(Math.max(0, article.span.start - 2), article.span.start));

const isSlashAbbreviation = (source: string, next: Token): boolean =>
  ONE_CAPITAL.test(next.surface) && SLASH_JOINED.test(source.slice(next.span.end, next.span.end + 2));

/** The sound knowledge of lexicon article-sound, by group. */
export type ArticleSounds = {
  readonly vowelLetters: ReadonlySet<string>;
  readonly vowelLetterNames: ReadonlySet<string>;
  readonly eitherLetterNames: ReadonlySet<string>;
  readonly consonant: readonly string[];
  readonly vowel: readonly string[];
  readonly word: ReadonlySet<string>;
  readonly either: readonly string[];
};

const ofGroup = (lexicon: Lexicon, group: string): string[] => lexicon.filter((entry) => entry.group === group).map((entry) => entry.pattern);

export const articleSoundsOf = (lexicon: Lexicon): ArticleSounds => ({
  vowelLetters: new Set(ofGroup(lexicon, "vowel-letter")),
  vowelLetterNames: new Set(ofGroup(lexicon, "letter-name-vowel")),
  eitherLetterNames: new Set(ofGroup(lexicon, "letter-name-either")),
  consonant: ofGroup(lexicon, "consonant"),
  vowel: ofGroup(lexicon, "vowel"),
  word: new Set(ofGroup(lexicon, "word")),
  either: ofGroup(lexicon, "either"),
});

const startsWithAny = (word: string, starts: readonly string[]): boolean => starts.some((start) => word.startsWith(start));

/** Whether a word in lower or mixed case starts with a vowel sound; undefined when it is said both ways. */
const wordSound = (word: string, sounds: ArticleSounds): boolean | undefined => {
  const lower = word.toLowerCase();
  if (startsWithAny(lower, sounds.either)) return undefined;
  if (startsWithAny(lower, sounds.vowel)) return true;
  if (startsWithAny(lower, sounds.consonant)) return false;
  return sounds.vowelLetters.has(lower.charAt(0));
};

/** Capitals longer than this that hold a vowel may be said as a word (SALT, GIF), so only the lexicon decides them. */
const SPELLED_OUT_LENGTH = 3;

/** Whether capitals not in the lexicon are surely said letter by letter: short (MBA), or with no vowel to say (HTTP). */
const isSpelledOut = (word: string, sounds: ArticleSounds): boolean =>
  word.length <= SPELLED_OUT_LENGTH || ![...word.toLowerCase()].some((letter) => sounds.vowelLetters.has(letter));

/**
 * Whether a word starts with a vowel sound. Capitals are read as the lexicon says (a NASA probe), else letter by letter when
 * surely spelled out (an MBA). undefined when the word may be said both ways (a SQL, an SQL; a or an HTTP) or nothing says how.
 */
export const startsWithVowelSound = (word: string, sounds: ArticleSounds): boolean | undefined => {
  const head = initialismHead(word);
  if (head !== undefined) return startsWithVowelSound(head, sounds);
  if (isSaidEitherWay(word)) return undefined;
  if (isLoneLetter(word)) return sounds.eitherLetterNames.has(word.toUpperCase()) ? undefined : sounds.vowelLetterNames.has(word.toUpperCase());
  if (LETTER_BEFORE_CAPITALS.test(word)) return sounds.vowelLetterNames.has(word.charAt(0).toUpperCase());
  if (HAS_LOWER.test(word)) return wordSound(word, sounds);
  if (sounds.either.includes(word) || sounds.eitherLetterNames.has(word.charAt(0))) return undefined;
  if (sounds.word.has(word)) return wordSound(word, sounds);
  return isSpelledOut(word, sounds) ? sounds.vowelLetterNames.has(word.charAt(0)) : undefined;
};

const ARTICLES: Readonly<Record<string, boolean>> = { a: false, an: true };

/** The article the next word takes, written in the case of the one written ("A apple" → "An"). */
const fitting = (written: string, vowel: boolean): string => {
  const article = vowel ? "an" : "a";
  return written.charAt(0) === written.charAt(0).toUpperCase() ? `${article.charAt(0).toUpperCase()}${article.slice(1)}` : article;
};

type Slip = { readonly article: Token; readonly next: Token; readonly fits: string };

/** An article that does not fit the sound of the word after it. */
const WORD = /\p{L}/u;

/**
 * Whether a token is the article "a" or "an": lower case, or capitalised as the first word of the sentence. A capital A
 * inside a sentence is a letter ("grade A eggs", "vitamin A intake").
 */
const isArticle = (token: Token, at: number, tokens: readonly Token[]): boolean => {
  const first = tokens.findIndex((candidate) => WORD.test(candidate.surface));
  return token.surface === token.surface.toLowerCase() || at === first;
};

/** No article "a" stands before a plural: "the eight a indices" names the index by its letter. */
const isPlural = (token: Token): boolean => token.pos === "NOUN" && token.features?.["Number"] === "Plur";

const UPPER_START = /^\p{Lu}/u;

/** A line of just "A" and a capitalised word ("A Index", "A AMS") is a headword named by its letter, not an article. */
const isLetterHeadword = (tokens: readonly Token[], at: number): boolean => {
  const words = tokens.filter((token) => WORD.test(token.surface));
  return words.length === 2 && words[0] === tokens[at] && tokens[at]?.surface === "A" && UPPER_START.test(words[1]?.surface ?? "");
};

/** An article and the word after it, with whether the article is "an" and whether the word starts with a vowel sound. */
type ArticlePair = { readonly article: Token; readonly next: Token; readonly takesAn: boolean; readonly vowel: boolean };

const articlePairAt = (source: string, tokens: readonly Token[], at: number, sounds: ArticleSounds): ArticlePair | undefined => {
  const article = tokens[at];
  const next = tokens[at + 1];
  const takesAn = ARTICLES[article?.surface.toLowerCase() ?? ""];
  if (article === undefined || next === undefined || takesAn === undefined || !isArticle(article, at, tokens)) return undefined;
  if (!CONTENT.has(next.pos) || !LETTER_START.test(next.surface)) return undefined;
  if (isPlural(next) || isLetterHeadword(tokens, at)) return undefined;
  if (!adjacent(source, article, next) || isGlued(source, article) || isSlashAbbreviation(source, next)) return undefined;
  const vowel = startsWithVowelSound(next.surface, sounds);
  return vowel === undefined ? undefined : { article, next, takesAn, vowel };
};

const slipOf = (pair: ArticlePair): Slip | undefined =>
  pair.vowel === pair.takesAn ? undefined : { article: pair.article, next: pair.next, fits: fitting(pair.article.surface, pair.vowel) };

const SOUNDED_H = /^[hH]\p{Ll}/u;

/** An article before a word whose h is sounded (a hospital, an hospital). */
const isBeforeSoundedH = (pair: ArticlePair): boolean => !pair.vowel && SOUNDED_H.test(pair.next.surface);

const slipFinding = (sentence: Sentence, slip: Slip): Finding => ({
  rule: "",
  severity: "warning",
  line: 0,
  column: 0,
  quote: sentence.text.trim(),
  values: { matched: `${slip.article.surface} ${slip.next.surface}`, article: slip.fits, offset: slip.article.span.start },
});

/**
 * "a" before a vowel sound or "an" before a consonant sound (a apple, an user), by the sound knowledge in the lexicon. A
 * document whose style is "an" before a sounded h (an hospital; article-h-style.ts) is not reported there.
 */
export const articleSound: Detector = (doc, options): Finding[] => {
  const sounds = articleSoundsOf(options.lexicon ?? []);
  const pairs = doc.sentences.flatMap((sentence) => {
    const tokens = sentence.tokens ?? [];
    return tokens.flatMap((_token, at) => articlePairAt(doc.source, tokens, at, sounds) ?? []).map((pair) => ({ sentence, pair }));
  });
  const anBeforeH = writesAnBeforeH(pairs.filter(({ pair }) => isBeforeSoundedH(pair)).map(({ pair }) => ({ an: pair.takesAn })));
  const findings = pairs.flatMap(({ sentence, pair }) => {
    const slip = anBeforeH && isBeforeSoundedH(pair) ? undefined : slipOf(pair);
    return slip === undefined ? [] : [slipFinding(sentence, slip)];
  });
  return findings.length < options.limit ? [] : findings;
};

const ADJECTIVE = "ADJ";

type Intensified = { readonly sentence: Sentence; readonly matched: string; readonly offset: number };

type IntensifierWords = {
  readonly intensifiers: Lexicon;
  readonly exceptions: ReadonlySet<string>;
  /** Words after a noun that make it an adjective (便利な, 静かだ). Japanese only: its adjectival nouns are tagged as nouns. */
  readonly copulas: ReadonlySet<string>;
};

/** An adjective, or a noun the lexicon's copula, an auxiliary (not the particle で), makes one: 便利 in 便利な. */
const isAdjectiveAt = (tokens: readonly Token[], at: number, copulas: ReadonlySet<string>): boolean => {
  const token = tokens[at];
  if (token?.pos === ADJECTIVE) return true;
  const after = tokens[at + 1];
  return token?.pos === "NOUN" && after?.pos === "AUX" && copulas.has(after.surface);
};

const isBlank = (token: Token): boolean => token.surface.trim() === "";

/** For each token, the index of the last non-blank token before it, or -1: one pass, so a long sentence is not rescanned per token. */
const previousWords = (tokens: readonly Token[]): number[] =>
  tokens.reduce<{ readonly before: number[]; readonly last: number }>(
    ({ before, last }, token, index) => {
      before.push(last);
      return { before, last: isBlank(token) ? last : index };
    },
    { before: [], last: -1 },
  ).before;

/** The intensifier that ends at `end` (past a line break: 非常に / 危険), as the index of its first token. */
const intensifierStart = (tokens: readonly Token[], end: number, intensifiers: Lexicon): number | undefined => {
  const entry = intensifiers.find((candidate) => entryEndsAt(tokens, candidate, end));
  return entry === undefined ? undefined : end - (entry.tokens?.length ?? 1);
};

/** The intensifier and the adjective as words: "very important" in a spaced language, 非常に危険 in one measured in characters. */
const matchedText = (tokens: readonly Token[], start: number, at: number, spaced: boolean): string =>
  tokens
    .slice(start, at + 1)
    .filter((token) => !isBlank(token))
    .map((token) => token.surface)
    .join(spaced ? " " : "");

/** The lexicon's intensifier right before an adjective ("very important"), not before an excepted word ("the very first"). */
const intensifiedIn = (source: string, sentence: Sentence, words: IntensifierWords, spaced: boolean): Intensified[] => {
  const tokens = sentence.tokens ?? [];
  const before = previousWords(tokens);
  return tokens.flatMap((next, at) => {
    const lastAt = before[at] ?? -1;
    const start = intensifierStart(tokens, lastAt + 1, words.intensifiers);
    const first = start === undefined ? undefined : tokens[start];
    const last = tokens[lastAt];
    if (start === undefined || first === undefined || last === undefined || !isAdjectiveAt(tokens, at, words.copulas)) return [];
    if (!adjacent(source, last, next) || words.exceptions.has(next.surface.toLowerCase())) return [];
    return [{ sentence, matched: matchedText(tokens, start, at, spaced), offset: first.span.start }];
  });
};

const EXCEPTIONS = "very-exception";
const COPULAS = "very-copula";

/** "very" + adjective, dense for the document's length: each one leans on "very" instead of a stronger word. */
export const intensifiedAdjective: Detector = (doc, options): Finding[] => {
  const words = {
    intensifiers: options.lexicon ?? [],
    exceptions: new Set((doc.lexicons[EXCEPTIONS] ?? []).map((entry) => entry.pattern)),
    copulas: new Set((doc.lexicons[COPULAS] ?? []).map((entry) => entry.pattern)),
  };
  const spaced = doc.lengthUnit !== "char";
  return densityFindings(
    doc,
    doc.sentences.flatMap((sentence) => intensifiedIn(doc.source, sentence, words, spaced)),
    options.limit,
  );
};
