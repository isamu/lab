// How a document writes its numbers: 3件 or 三件, 1,000 or 1000, 10% or 10％ or 10パーセント, three files or 3 files.
// Each kind is compared within the document and the less common style is reported; neither is called right. Pure; the
// words (counters, kanji numerals, percent units, number words) come from the language's lexicons.
import { escapeRegExp } from "../orthography.ts";
import { ordinalTermVariants } from "./ordinal-term-variant.ts";
import { QUOTATION_MARKS, isWithinAny, quotedSpans } from "../quoted-span.ts";
import { isCitation } from "./kutoten-consistency.ts";
import { inDocumentOrder } from "../structure/issues.ts";
import { groupsFromFiveDigits, isFigureByConvention } from "./number-style-figure.ts";
import type { Detector, Finding, ProseDocument, Sentence, Span, StructureNode, Token } from "../plugin.ts";

export type NumberKind = "count" | "grouping" | "percent" | "count-small" | "count-large";

/** One number as written: its kind, the style it is written in, the text, and where it starts in the document. */
export type NumberMark = { readonly kind: NumberKind; readonly style: string; readonly written: string; readonly offset: number };

/** The language's words for numbers. countWords is in order from one (the position is the value). */
export type NumberWords = {
  readonly counters: readonly string[];
  readonly kanji: readonly string[];
  readonly percentUnits: readonly string[];
  readonly countWords: readonly string[];
  /** Plural nouns of measure (days, miles) that take figures in every style: a number before one is not a count. */
  readonly figureNouns: readonly string[];
  /** Words written before a number to name one of a series (Grade 5, Room 12): the number after one is not a count. */
  readonly nameWords: readonly string[];
  /** What joins a series of numbers one name word names (Level 6 and 7; Level 6 to 8). */
  readonly nameJoiners: readonly string[];
  /** Kanji counts read the native way (二通り, ふたとおり): written in kanji whatever the document's style for counts. */
  readonly nativeCounts: readonly string[];
  /** Words that make a number and its counter the name of a thing (十円玉, 千円札): written either way, not a count. */
  readonly nameSuffixes: readonly string[];
};

const alternation = (words: readonly string[]): string =>
  words
    .toSorted((left, right) => right.length - left.length)
    .map(escapeRegExp)
    .join("|");

const DIGIT_RUN = "[0-9０-９]+(?:[,，.．][0-9０-９]+)*";

// ───────── counts in Japanese: 3件 or 三件 ─────────

/**
 * A number right before a counter. Not after a kanji, a kana prolonged mark or 第 (統一, 唯一, 第三回 are words or ordinals),
 * nor after a letter or digit (part of a code).
 */
const countPattern = (words: NumberWords): RegExp | undefined => {
  if (words.counters.length === 0 || words.kanji.length === 0) return undefined;
  const kanji = `[${words.kanji.map(escapeRegExp).join("")}]+`;
  return new RegExp(`(?<![\\p{Script=Han}A-Za-z0-9０-９.．])(?:(${DIGIT_RUN}[万億]?)|(${kanji}))\\s?(?:${alternation(words.counters)})`, "gu");
};

/**
 * 一 alone is the idiom (一つ, 一人, 一回) a document writes in kanji whatever its style for counts. A run of magnitudes only
 * (万人, 百人一首, 千人) is as often a word as a number.
 */
const MAGNITUDES = /^[一百千万億]+$/u;

const isIdiomNumeral = (numeral: string): boolean => MAGNITUDES.test(numeral);

/**
 * A number set off by a space from a word that only begins with a counter: 三, a space, 人事委員会 is the item number 三 of a list,
 * not 三人. The tokenizer reads 人事 as one word there and 人 alone in 3 人が来た.
 */
const isBeforeLongerWord = (numeral: string, written: string, offset: number, tokens: readonly Token[]): boolean => {
  const counter = written.slice(numeral.length).trimStart();
  if (counter.length === written.length - numeral.length) return false;
  const word = tokens.find((token) => token.span.start === offset + written.length - counter.length);
  return word !== undefined && word.surface.length > counter.length;
};

/** The ordinal suffix (三枚目): a word the tokenizer joins to a count that is still a number of things. */
const ORDINAL_SUFFIX = "目";

/**
 * A kanji numeral and counter that open a longer word (二枚貝, 二枚舌, 三人称): the tokenizer reads the whole as one noun, a name
 * for a thing rather than a count of it, and digits could not be written there.
 */
const isInsideWord = (written: string, offset: number, tokens: readonly Token[]): boolean => {
  const word = tokens.find((token) => token.span.start === offset);
  if (word === undefined || word.surface.length <= written.length || !word.surface.startsWith(written)) return false;
  return word.surface.slice(written.length) !== ORDINAL_SUFFIX;
};

/** A number and counter that a name word follows (十円玉, 100円玉, 五円硬貨): the name of a coin or a note, not a count of yen. */
const namesThing = (text: string, end: number, words: NumberWords): boolean =>
  words.nameSuffixes.some((suffix) => suffix !== "" && text.startsWith(suffix, end));

const countMarks = (text: string, base: number, words: NumberWords, tokens: readonly Token[]): NumberMark[] => {
  const pattern = countPattern(words);
  if (pattern === undefined) return [];
  return [...text.matchAll(pattern)].flatMap((match): NumberMark[] => {
    const [written, digits, kanji] = match;
    if (namesThing(text, match.index + written.length, words)) return [];
    if (kanji !== undefined && (isIdiomNumeral(kanji) || words.nativeCounts.includes(written) || isInsideWord(written, base + match.index, tokens))) return [];
    if (isBeforeLongerWord(digits ?? kanji ?? "", written, base + match.index, tokens)) return [];
    return [{ kind: "count", style: digits === undefined ? "kanji" : "digits", written, offset: base + match.index }];
  });
};

// ───────── digit grouping: 1,000 or 1000 ─────────

const GROUPED = /^[0-9０-９]{1,3}(?:[,，][0-9０-９]{3})+$/u;

const DIGITS_AND_COMMAS = /[0-9０-９]+(?:[,，][0-9０-９]+)*/gu;
const PLAIN_BIG = /^[1-9１-９][0-9０-９]{3,}$/u;

/** Next to one of these, a run of digits is part of a code, a version, a date, a time, a phone number or a decimal. */
const NOT_BEFORE = /[\p{L}\p{N}.,，．#＃/:：\-－_]/u;
const NOT_AFTER = /[\p{N}.,，．:：\-－/]/u;

type DigitRun = { readonly written: string; readonly index: number };

/**
 * A hexadecimal code such as a commit hash (2704b2d): after the digits, a–f letters and digits mixed (a letter, then a
 * digit), seven characters or more in all, to a word's end. A word glued to a number (10000face) has no digit after it.
 */
const HEX_RUN = /^[0-9a-f]+/u;
const LETTER_THEN_DIGIT = /[a-f]\d/u;
const WORD_GOES_ON = /^[\p{L}\p{N}]/u;
const HEX_CODE_MIN = 7;

const isHexCode = (written: string, after: string): boolean => {
  const tail = HEX_RUN.exec(after)?.[0];
  if (tail === undefined || WORD_GOES_ON.test(after.slice(tail.length))) return false;
  return /^\d+$/u.test(written) && LETTER_THEN_DIGIT.test(tail) && written.length + tail.length >= HEX_CODE_MIN;
};

/** A word that says a quantity is about so much (約1500): a number right after it is a quantity, not part of a code. */
const APPROXIMATELY = "約";

const isOpenBefore = (text: string, index: number): boolean => {
  const before = text.charAt(index - 1);
  return before === APPROXIMATELY || !NOT_BEFORE.test(before);
};

/** Each number of four digits or more standing alone, grouped (1,000) or not (1000). */
const bigNumbers = (text: string): DigitRun[] =>
  [...text.matchAll(DIGITS_AND_COMMAS)].flatMap((match): DigitRun[] => {
    const written = match[0];
    const after = text.slice(match.index + written.length);
    const standsAlone = isOpenBefore(text, match.index) && !NOT_AFTER.test(after.charAt(0)) && !isHexCode(written, after);
    return standsAlone && (GROUPED.test(written) || PLAIN_BIG.test(written)) ? [{ written, index: match.index }] : [];
  });

const CURRENCY_BEFORE = /[$¥￥€£]\s?$/u;

/** A capitalised word or abbreviation right before (H.R. 5376, Form 1040, No. 12345): the number is a label, never grouped. */
const isLabelBefore = (before: string): boolean => /\s$/u.test(before) && /^\p{Lu}/u.test(before.trimEnd().split(/\s/u).at(-1) ?? "");

/** A four-digit number in this range is most often a year (2019 annual report), which is never grouped. */
const YEAR_LIKE = { from: 1000, to: 2199 };

const FOUR_DIGITS = 4;

const isYearLike = (digits: string): boolean => {
  const value = Number(digits.normalize("NFKC"));
  return digits.length === FOUR_DIGITS && value >= YEAR_LIKE.from && value <= YEAR_LIKE.to;
};

/** What follows a quantity: a counter or 円 / 万 (Japanese), or a word in lower case (10000 users). */
/** A counter or 円 / 万 / 億 right after (with at most one space): the number counts something in Japanese. */
const countedAfter = (after: string, words: NumberWords): boolean => {
  const next = after.replace(/^\s/u, "");
  return /^[万億円]/u.test(next) || words.counters.some((counter) => next.startsWith(counter));
};

/** What follows a quantity: a Japanese counter, or a word in lower case (10000 users). */
const quantityAfter = (after: string, words: NumberWords): boolean => /^\s?[a-z]/u.test(after) || countedAfter(after, words);

/** The numbers after this one in a list that shares one unit (約1500、3,000、9,000m): each item takes the unit written after the last. */
const LIST_TAIL = /^(?:[、，]\s?約?[0-9０-９]+(?:[,，][0-9０-９]{3})*)+/u;

const GROUPED_ITEM = /[0-9０-９][,，][0-9０-９]{3}/u;

/** What follows a number, past the rest of the list it heads or stands in, and whether that list groups its digits (years never do). */
const afterList = (after: string): { readonly rest: string; readonly beforeGrouped: boolean } => {
  const tail = LIST_TAIL.exec(after)?.[0] ?? "";
  return { rest: after.slice(tail.length), beforeGrouped: GROUPED_ITEM.test(tail) };
};

/** How far back to look for a currency sign or a label word. The sentence may start right after one (H.R. ends a sentence). */
const BEFORE_REACH = 16;

const groupingMarks = (text: string, base: number, words: NumberWords, source: string): NumberMark[] =>
  bigNumbers(text).flatMap(({ written, index }): NumberMark[] => {
    const grouped = GROUPED.test(written);
    const before = source.slice(Math.max(0, base + index - BEFORE_REACH), base + index);
    const { rest: after, beforeGrouped } = afterList(text.slice(index + written.length));
    const currency = CURRENCY_BEFORE.test(before);
    if (!currency && !quantityAfter(after, words)) return [];
    if (!grouped && isLabelBefore(before)) return [];
    if (!grouped && !currency && !beforeGrouped && isYearLike(written) && !countedAfter(after, words)) return [];
    return [{ kind: "grouping", style: grouped ? "grouped" : "plain", written, offset: base + index }];
  });

// ───────── percent: 10% or 10％ or 10パーセント, 10% or 10 percent ─────────

const percentMarks = (text: string, base: number, words: NumberWords): NumberMark[] => {
  if (words.percentUnits.length === 0) return [];
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}.．,，])(${DIGIT_RUN})\\s?(${alternation(words.percentUnits)})(?![A-Za-z])`, "gu");
  return [...text.matchAll(pattern)].map((match) => ({
    kind: "percent",
    style: (match[2] ?? "").toLowerCase(),
    written: match[0],
    offset: base + match.index,
  }));
};

// ───────── counts in English: three files or 3 files ─────────

const SMALL_FROM = 2;
const LARGE_FROM = 10;

const valueOf = (surface: string, words: readonly string[]): number | undefined => {
  if (/^\d+$/u.test(surface)) return Number(surface);
  const at = words.indexOf(surface.toLowerCase());
  return at === -1 ? undefined : at + 1;
};

const isCountedNoun = (token: Token | undefined, figureNouns: readonly string[]): boolean =>
  token?.pos === "NOUN" && token.features?.["Number"] === "Plur" && !figureNouns.includes(token.surface.toLowerCase());

/**
 * Whether the text ends in one of the name words, standing as a word of its own (Grade 5, No. 5), or in one and a series of
 * numbers it names (Level 6 and 7): joiners are the words that join such a series.
 */
const endsInNameWord = (before: string, nameWords: readonly string[], joiners: readonly string[]): boolean => {
  if (nameWords.length === 0) return false;
  const series = joiners.length === 0 ? "" : `(?:\\d+\\s*(?:${alternation(joiners)})\\s*)*`;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternation(nameWords)})\\s*${series}$`, "u").test(before);
};

/** A figure glued to the word or the dot before it (php7.4-fpm, v2) is part of a name or a version, not a count. */
const GLUED_TO_NAME = /[\p{L}\p{N}._]$/u;

/**
 * A figure right after the clock time that opens a log entry (- 17:59 4 pages are sent) opens a log line, not prose, so
 * it is not a vote on how the document writes counts.
 */
const OPENS_LOG_ENTRY = /^\s*(?:[-*+]\s+)?\d{1,2}:\d{2}(?::\d{2})?\s+$/u;

/**
 * A number before a plural noun (three files, 3 files), from two to the last number word the language lists. One is a
 * pronoun as often as a count. A number word that opens the sentence is spelt out by every style, so it is not counted,
 * nor a number after a name word (Grade 5 students), which names the group rather than counting it.
 */
const englishCountMarks = (sentence: Sentence, words: NumberWords): NumberMark[] => {
  const tokens = sentence.tokens ?? [];
  return tokens.flatMap((token, index): NumberMark[] => {
    const value = valueOf(token.surface, words.countWords);
    if (value === undefined || value < SMALL_FROM || value > words.countWords.length || index === 0 || !isCountedNoun(tokens[index + 1], words.figureNouns))
      return [];
    const before = sentence.text.slice(0, token.span.start - sentence.span.start);
    if (endsInNameWord(before, words.nameWords, words.nameJoiners) || GLUED_TO_NAME.test(before) || OPENS_LOG_ENTRY.test(before)) return [];
    if (isFigureByConvention(before, sentence.text.slice(token.span.end - sentence.span.start))) return [];
    const style = /^\d+$/u.test(token.surface) ? "digits" : "words";
    return [{ kind: value < LARGE_FROM ? "count-small" : "count-large", style, written: token.surface, offset: token.span.start }];
  });
};

// ───────── the document ─────────

/** Every number mark in a sentence, less those inside a quotation. */
export const numberMarksIn = (sentence: Sentence, words: NumberWords, language: string, source: string): NumberMark[] => {
  const base = sentence.span.start;
  const marks = [
    ...countMarks(sentence.text, base, words, sentence.tokens ?? []),
    ...groupingMarks(sentence.text, base, words, source),
    ...percentMarks(sentence.text, base, words),
    ...(language === "ja" ? [] : englishCountMarks(sentence, words)),
  ];
  const quoted: readonly Span[] = quotedSpans(sentence.text, QUOTATION_MARKS);
  return marks.filter((mark) => !isWithinAny(quoted, { start: mark.offset - base, end: mark.offset - base + mark.written.length }));
};

const PERCENT = 100;

/**
 * The marks not in the document's usual style, when they are few enough to be slips: at most limitPercent of the kind.
 * The usual style is the most common one; on a tie, the one the document used first.
 */
export const minorityStyles = (marks: readonly NumberMark[], limitPercent: number): { readonly odd: NumberMark[]; readonly usual: NumberMark | undefined } => {
  const counts = new Map<string, number>();
  marks.forEach((mark) => counts.set(mark.style, (counts.get(mark.style) ?? 0) + 1));
  if (counts.size < 2) return { odd: [], usual: undefined };
  const most = Math.max(...counts.values());
  const usual = marks.find((mark) => counts.get(mark.style) === most);
  const odd = marks.filter((mark) => mark.style !== usual?.style);
  return odd.length * PERCENT > limitPercent * marks.length ? { odd: [], usual } : { odd, usual };
};

const wordsOf = (doc: ProseDocument): NumberWords => {
  const patterns = (id: string): string[] => (doc.lexicons[id] ?? []).map((entry) => entry.pattern);
  return {
    counters: patterns("numeral-counter"),
    kanji: patterns("numeral-kanji"),
    percentUnits: patterns("percent-unit"),
    countWords: patterns("count-number"),
    figureNouns: patterns("figure-noun"),
    nameWords: patterns("number-name-word"),
    nameJoiners: patterns("figure-number-joiner"),
    nativeCounts: patterns("numeral-native-count"),
    nameSuffixes: patterns("numeral-name-suffix"),
  };
};

const KINDS: readonly NumberKind[] = ["count", "grouping", "percent", "count-small", "count-large"];

const findingOf = (mark: NumberMark, usual: NumberMark, count: number, of: number, limit: number): Finding => ({
  rule: "number-style-consistency",
  severity: "info",
  line: 0,
  column: 0,
  quote: mark.written,
  values: { written: mark.written, usual: usual.written, count, of, limit, offset: mark.offset },
  variant: mark.kind,
});

const isInArticle = (mark: NumberMark, articles: readonly Span[]): boolean =>
  isWithinAny(articles, { start: mark.offset, end: mark.offset + mark.written.length });

/**
 * The marks of the document's own text. A document that is not a statute and sets out articles where most of its numbers are
 * outside them (a manual quoting the order its fees rest on) quotes the law there, and the law keeps its own numerals
 * (二千四百円). A document whose numbers are mostly inside its articles (work rules) is written in articles itself.
 */
export const ownMarks = (marks: readonly NumberMark[], articles: readonly Span[]): readonly NumberMark[] => {
  const outside = marks.filter((mark) => !isInArticle(mark, articles));
  return outside.length > marks.length - outside.length ? outside : marks;
};

/** A numbered heading of the document's own outline (2.1 Corpus) is read as an article too; a law's article names its unit (第5条, Article 5). */
const OUTLINE_NUMBER = /^[\d.]+$/u;

const isLawArticle = (node: StructureNode): boolean => node.kind === "article" && !OUTLINE_NUMBER.test(String(node.attrs["label"] ?? ""));

const lawArticleSpans = (doc: ProseDocument): Span[] =>
  doc.structure === undefined ? [] : inDocumentOrder(doc.structure).flatMap((node) => (isLawArticle(node) ? [node.span] : []));

const isMixed = (marks: readonly NumberMark[]): boolean => new Set(marks.map((mark) => mark.style)).size > 1;

const plainGroupings = (marks: readonly NumberMark[]): string[] =>
  marks.filter((mark) => mark.kind === "grouping" && mark.style === "plain").map((mark) => mark.written);

/** The marks less those of digit grouping when the document groups from five digits on, which leaves nothing to compare. */
const withoutOneGroupingStyle = (marks: readonly NumberMark[], source: string): readonly NumberMark[] =>
  groupsFromFiveDigits(plainGroupings(marks), source) ? marks.filter((mark) => mark.kind !== "grouping") : marks;

/** For each kind of number, the marks written in the document's less common style. */
export const numberStyleConsistency: Detector = (doc, options): Finding[] => {
  const words = wordsOf(doc);
  const own = doc.sentences.filter((sentence) => sentence.embeddedLanguage === undefined && !isCitation(sentence, doc.source));
  const written = own.flatMap((sentence) => numberMarksIn(sentence, words, doc.language, doc.source));
  const terms = ordinalTermVariants(own, options.limit);
  // doc.structure builds the tree when first read: a document with one style in every kind has nothing to report either way.
  if (!KINDS.some((kind) => isMixed(written.filter((mark) => mark.kind === kind)))) return terms;
  const marks = withoutOneGroupingStyle(ownMarks(written, lawArticleSpans(doc)), doc.source);
  const kinds = KINDS.flatMap((kind) => {
    const ofKind = marks.filter((mark) => mark.kind === kind);
    const { odd, usual } = minorityStyles(ofKind, options.limit);
    return usual === undefined ? [] : odd.map((mark) => findingOf(mark, usual, odd.length, ofKind.length, options.limit));
  });
  return [...kinds, ...terms];
};
