import type { Span } from "../plugin.ts";

/**
 * The writer's own anniversary ("今年20周年を迎えます", "This year we celebrate our 20th anniversary"), read so that
 * elapsed-years-mismatch can count it from the founding year. Pure: the words come from the lexicons.
 *
 * An anniversary is the writer's own only when the words just before its number say so (今年, 当社は, our), or the
 * words after it do (of our founding), and its sentence says it is now (今年, this year): a past anniversary ("we
 * celebrated our 5th anniversary") and someone else's (国交正常化50周年, "on its 50th anniversary") are left alone, as
 * is a sentence with two anniversaries, a rough figure (約20周年) and a range (10〜20周年).
 */
export type AnniversaryWords = {
  /** 周年, anniversary. */
  readonly units: readonly string[];
  /** The ordinal endings written after the number (st, nd, rd, th). */
  readonly suffixes: readonly string[];
  /** Words just before the number. A lead in the group "sentence" ties only to a founding year in its own sentence. */
  readonly leads: readonly { readonly pattern: string; readonly group?: string | undefined }[];
  /** Words just after the unit that tie the anniversary to the writer's founding (of our founding). */
  readonly tails: readonly string[];
  /** Words that say the sentence is about now (今年, this year). */
  readonly nows: readonly string[];
};

/** "document": the founding year may come from anywhere in the document; "sentence": only from its own sentence. */
export type AnniversaryTie = "document" | "sentence";

export type Anniversary = Span & { readonly amount: number; readonly tie: AnniversaryTie };

type Numeral = Span & { readonly amount: number };

const NUMBER = /(?<![\p{N}.,])[0-9０-９]+(?![\p{N}.,])/gu;
const LATIN_LETTER = /\p{Script=Latin}/u;
const WORD_CHAR = /[\p{L}\p{N}]/u;
const LEADING_SPACE = /^\s*/u;
const PAUSE = new Set([" ", "\t", "\n", "\u3000", "、", "，", ","]);

const withoutTrailingPause = (text: string): string => {
  let end = text.length;
  while (end > 0 && PAUSE.has(text.charAt(end - 1))) end -= 1;
  return text.slice(0, end);
};

const startsWithWord = (text: string, word: string): boolean => {
  if (word === "" || !text.toLowerCase().startsWith(word.toLowerCase())) return false;
  return !LATIN_LETTER.test(word) || !WORD_CHAR.test(text.charAt(word.length));
};

const endsWithWord = (text: string, word: string): boolean => {
  if (word === "" || !text.toLowerCase().endsWith(word.toLowerCase())) return false;
  return !LATIN_LETTER.test(word) || !WORD_CHAR.test(text.charAt(text.length - word.length - 1));
};

/** The word stands somewhere in the text; a Latin word only between word breaks ("today", not "todays"). */
const containsWord = (text: string, word: string): boolean => {
  const lower = text.toLowerCase();
  const needle = word.toLowerCase();
  if (needle === "") return false;
  for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, at + 1)) {
    if (startsWithWord(lower.slice(at), needle) && endsWithWord(lower.slice(0, at + needle.length), needle)) return true;
  }
  return false;
};

/** Where the unit after the number (and its ordinal ending) ends, or undefined when no unit follows. */
const unitEnd = (text: string, numberEnd: number, words: AnniversaryWords): number | undefined => {
  const rest = text.slice(numberEnd);
  const suffix = words.suffixes.find((candidate) => rest.toLowerCase().startsWith(candidate.toLowerCase())) ?? "";
  const afterSuffix = rest.slice(suffix.length);
  const space = LEADING_SPACE.exec(afterSuffix)?.[0] ?? "";
  const unit = words.units.find((candidate) => startsWithWord(afterSuffix.slice(space.length), candidate));
  return unit === undefined ? undefined : numberEnd + suffix.length + space.length + unit.length;
};

const numeralsIn = (text: string, words: AnniversaryWords): Numeral[] =>
  [...text.matchAll(NUMBER)].flatMap((match): Numeral[] => {
    const end = unitEnd(text, match.index + match[0].length, words);
    return end === undefined ? [] : [{ start: match.index, end, amount: Number(match[0].normalize("NFKC")) }];
  });

const tieOf = (text: string, numeral: Numeral, words: AnniversaryWords): AnniversaryTie | undefined => {
  const after = text.slice(numeral.end).trimStart();
  if (words.tails.some((tail) => startsWithWord(after, tail))) return "document";
  const before = withoutTrailingPause(text.slice(0, numeral.start));
  if (before === "") return "document";
  const lead = words.leads
    .filter((candidate) => endsWithWord(before, candidate.pattern))
    .toSorted((left, right) => right.pattern.length - left.pattern.length)[0];
  if (lead === undefined) return undefined;
  return lead.group === "sentence" ? "sentence" : "document";
};

const inSentence = (source: string, sentence: Span, words: AnniversaryWords): Anniversary[] => {
  const text = source.slice(sentence.start, sentence.end);
  const numerals = numeralsIn(text, words);
  const [numeral] = numerals;
  if (numerals.length !== 1 || numeral === undefined) return [];
  if (!words.nows.some((now) => containsWord(text, now))) return [];
  const tie = tieOf(text, numeral, words);
  return tie === undefined ? [] : [{ start: sentence.start + numeral.start, end: sentence.start + numeral.end, amount: numeral.amount, tie }];
};

/** Each sentence's one anniversary, when it is the writer's own and about now. */
export const ownAnniversaries = (source: string, sentences: readonly Span[], words: AnniversaryWords): Anniversary[] =>
  sentences.flatMap((sentence) => inSentence(source, sentence, words));
