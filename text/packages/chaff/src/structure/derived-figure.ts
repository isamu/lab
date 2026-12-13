// derived-figure-mismatch: the shared half. A figure as one sentence writes it (its currency sign, its number, its unit), the
// arithmetic that decides whether a stated difference or multiple is what its two values give, and the words of the vocabulary.
import { alternation, endsWithWord, wordAt, type Approximate, type Num } from "./part-share.ts";

export type Marked = { readonly pattern: string; readonly position: "before" | "after" };
export type Signed = { readonly pattern: string; readonly sign: 1 | -1 };
export type Weighted = { readonly pattern: string; readonly weight: number };

export type FigureVocabulary = {
  /** The mark of the earlier value ("from", 「から」) and of the later one ("to", 「へ」), with the side of the value it stands on. */
  readonly bases: readonly Marked[];
  readonly targets: readonly Marked[];
  /** Words that say which way the value moved (increase, 増加). */
  readonly directions: readonly Signed[];
  /** Words between a direction and its amount ("an increase of $20", "up by $20") or between an amount and its direction (「20万円の増加」). */
  readonly amountLinks: readonly string[];
  /** Words before a direction ("an increase"). */
  readonly articles: readonly string[];
  /** Words after an amount that measure it from another value ("up $20 since 2020", "over last year"). */
  readonly otherBases: readonly string[];
  /** The word of a multiple after its number ("times", 「倍」), and a multiple in one word ("twice"). */
  readonly times: readonly string[];
  readonly timesWords: readonly Weighted[];
  /** Numbers written as words ("three"). */
  readonly numberWords: readonly Weighted[];
  /** Between a value and its multiple (「200件の2倍」), and between a multiple and the value it gives (「2倍の400件」, ", at 400"). */
  readonly multipleOf: readonly string[];
  readonly multipleLinks: readonly string[];
  /** Words between a multiple and the value it is of ("three times last year's 100"). */
  readonly fillers: readonly string[];
  readonly multipliers: readonly string[];
  readonly percents: readonly string[];
  readonly approximates: readonly Approximate[];
  readonly yearUnits: readonly string[];
};

/** A number with its currency sign before it ("$") and its unit after it (「万円」, " million", " respondents"). */
export type Figure = Num & { readonly from: number; readonly to: number; readonly prefix: string; readonly suffix: string };

/** The rounding a value allows: half a step of its last written digit. */
export type Rounded = { readonly value: number; readonly decimals: number };

const HALF = 0.5;
const DECIMAL_BASE = 10;
/** A multiple is often said of a ratio near it (「3倍」 for 2.96); only one further off than this share is a slip. */
const MULTIPLE_SLACK = 0.05;
const CURRENCY = /\p{Sc}$/u;
const YEAR_LIKE = /^(?:1[89]|2[01])\d{2}$/u;
const GLUED_UNIT = /^[^\s0-9０-９.,，．、。・/／()（）「」%％:：;；]{1,3}/u;
const LATIN_WORDS = /^\s([A-Za-z][A-Za-z'’-]*)(?:\s([A-Za-z][A-Za-z'’-]*))?/u;

const halfStep = (decimals: number): number => HALF * DECIMAL_BASE ** -decimals;

const intervalOf = (rounded: Rounded, half: number): readonly [number, number] => [rounded.value - half, rounded.value + half];

const trailingZeros = (raw: string): number => {
  const digits = [...raw.replaceAll(/[,，]/gu, "")].reverse();
  const first = digits.findIndex((digit) => digit !== "0");
  return first < 0 ? 0 : first;
};

/** The step an amount may be rounded to: its last digit, or for a whole number ending in zeros, the last digit before them ($30 may be $26). */
const amountHalf = (amount: Rounded & { readonly raw: string }): number =>
  amount.decimals > 0 ? halfStep(amount.decimals) : HALF * DECIMAL_BASE ** trailingZeros(amount.raw);

/**
 * The difference the two values give, when the amount written (in the direction written) is one their rounding cannot reach;
 * undefined when it can, when the values moved the other way, or when they did not move.
 */
export const disagreeingDifference = (first: Rounded, second: Rounded, amount: Rounded & { readonly raw: string }, sign: 1 | -1): number | undefined => {
  const moved = (second.value - first.value) * sign;
  if (![first.value, second.value, amount.value].every(Number.isFinite) || moved <= 0 || amount.value <= 0) return undefined;
  const slack = halfStep(first.decimals) + halfStep(second.decimals) + amountHalf(amount);
  return Math.abs(moved - amount.value) > slack ? moved : undefined;
};

/** The multiple the two values give, when the multiple written is further from it than rounding and MULTIPLE_SLACK allow. */
export const disagreeingMultiple = (base: Rounded, result: Rounded, times: Rounded): number | undefined => {
  if (![base.value, result.value, times.value].every(Number.isFinite) || base.value <= 0 || result.value <= 0 || times.value <= 1) return undefined;
  const [baseLow, baseHigh] = intervalOf(base, halfStep(base.decimals));
  const [resultLow, resultHigh] = intervalOf(result, halfStep(result.decimals));
  if (baseLow <= 0) return undefined;
  const slack = Math.max(times.value * MULTIPLE_SLACK, times.decimals > 0 ? halfStep(times.decimals) : 0);
  const fits = resultHigh / baseLow >= times.value - slack && resultLow / baseHigh <= times.value + slack;
  return fits ? undefined : result.value / base.value;
};

const approximatesAt = (vocabulary: FigureVocabulary, position: Approximate["position"]): string[] =>
  vocabulary.approximates.filter((entry) => entry.position === position).map((entry) => entry.pattern);

/** A number glued to a word of scale after another number (「1億2,000万円」) is the tail of one amount, not an amount. */
const isTailOfAmount = (before: string, vocabulary: FigureVocabulary): boolean =>
  vocabulary.multipliers.length > 0 && new RegExp(`[0-9０-９](?:${alternation(vocabulary.multipliers)})$`, "iu").test(before);

/** The number with its currency sign, when it is a plain amount: no mark of a rough figure before it and not the tail of another. */
export const figureStart = (text: string, num: Num, vocabulary: FigureVocabulary): Figure | undefined => {
  const prefix = CURRENCY.exec(text.slice(0, num.start))?.[0] ?? "";
  const from = num.start - prefix.length;
  const before = text.slice(0, from);
  if (endsWithWord(before, approximatesAt(vocabulary, "before")) || isTailOfAmount(text.slice(0, num.start), vocabulary)) return undefined;
  return { ...num, from, to: num.end, prefix, suffix: "" };
};

/** The units a figure may have before what follows it: none, a few glued characters (「万円」), one or two Latin words (" million", " respondents"). */
const suffixCandidates = (rest: string): string[] => {
  const glued = GLUED_UNIT.exec(rest)?.[0] ?? "";
  const words = LATIN_WORDS.exec(rest);
  const latin = words === null ? [] : [` ${words[1] ?? ""}`, ...(words[2] === undefined ? [] : [words[0]])];
  return ["", ...[...Array(glued.length).keys()].map((index) => glued.slice(0, index + 1)), ...latin];
};

/** The shortest unit after the figure that the reading `next` accepts what follows; next returns how much it read, 0 for nothing. */
export const withSuffix = (text: string, figure: Figure, next: (rest: string) => number): { readonly figure: Figure; readonly end: number } | undefined => {
  const rest = text.slice(figure.end);
  const suffix = suffixCandidates(rest).find((candidate) => next(rest.slice(candidate.length)) > 0);
  if (suffix === undefined) return undefined;
  return { figure: { ...figure, to: figure.end + suffix.length, suffix }, end: figure.end + suffix.length + next(rest.slice(suffix.length)) };
};

/** The unit of a figure that ends a reading: the Latin word after it (" million", " hours"), else the glued unit it shares with another (「件」). */
export const withEndingSuffix = (text: string, figure: Figure, shared: string): Figure => {
  const rest = text.slice(figure.end);
  const word = LATIN_WORDS.exec(rest)?.[1];
  const glued = shared !== "" && rest.startsWith(shared) ? shared : "";
  const suffix = word === undefined ? glued : ` ${word}`;
  return { ...figure, to: figure.end + suffix.length, suffix };
};

/** How much of rest one of the words takes, after one optional space (0 when none is there). */
export const wordLength = (rest: string, words: readonly string[]): number => {
  const space = /^\s/u.test(rest) ? 1 : 0;
  const word = wordAt(rest.slice(space), words);
  return word === "" ? 0 : space + word.length;
};

const isLatinWord = (suffix: string): boolean => /^\s[A-Za-z]/u.test(suffix);

export const unitOf = (figure: Figure, vocabulary: FigureVocabulary): string => {
  if (!isLatinWord(figure.suffix)) return figure.suffix;
  const [word = ""] = figure.suffix.trim().split(/\s/u);
  return vocabulary.multipliers.some((multiplier) => multiplier.toLowerCase() === word.toLowerCase()) ? ` ${word}` : "";
};

/**
 * Whether the figures are counted in one unit: the same currency sign and unit, and a Latin noun after one and not after the
 * other ("from 150 to 200 respondents") is the same count; two different nouns ("3 hours … 90 minutes") are not.
 */
export const sameUnit = (figures: readonly Figure[], vocabulary: FigureVocabulary): boolean => {
  const [first] = figures;
  if (first === undefined) return false;
  const nouns = new Set(
    figures.filter((figure) => isLatinWord(figure.suffix) && unitOf(figure, vocabulary) === "").map((figure) => figure.suffix.toLowerCase()),
  );
  return nouns.size <= 1 && figures.every((figure) => figure.prefix === first.prefix && unitOf(figure, vocabulary) === unitOf(first, vocabulary));
};

/** A figure that is a percentage, a year, or rough by a word after its unit (「300万円以上」) is not compared. */
export const isComparable = (text: string, figure: Figure, vocabulary: FigureVocabulary): boolean => {
  const unit = figure.suffix.trim();
  const percent = vocabulary.percents.some((word) => unit.toLowerCase().startsWith(word.toLowerCase()));
  const year = YEAR_LIKE.test(figure.raw) && figure.prefix === "" && (unit === "" || vocabulary.yearUnits.includes(unit));
  const rough =
    approximatesAt(vocabulary, "after").some((word) => unit.includes(word)) || wordLength(text.slice(figure.to), approximatesAt(vocabulary, "after")) > 0;
  return !percent && !year && !rough;
};

/** A computed value written like the figure it stands for: its sign, its digits and its unit ("$20", 「200万円」, 「1.5倍」). */
export const shown = (value: number, decimals: number, around: Pick<Figure, "prefix" | "suffix">): string =>
  `${around.prefix}${new Intl.NumberFormat("en-US", { maximumFractionDigits: decimals }).format(value)}${around.suffix}`;

export type FigureSlip = {
  readonly offset: number;
  readonly end: number;
  readonly written: string;
  readonly first: string;
  readonly second: string;
  readonly computed: string;
};

/** The figure as the message shows it: its sign, its digits and its unit, without a noun after it ("$1.0 million", 「500万円」, "100"). */
export const writtenOf = (text: string, figure: Figure, vocabulary: FigureVocabulary): string =>
  `${figure.prefix}${text.slice(figure.start, figure.end)}${unitOf(figure, vocabulary)}`;

/** Separators between two parts of one reading (", ", 「、」). */
export const SEPARATOR = /^[\s、,，]*/u;

/** The figure that starts at `at`, after one optional space and its currency sign. */
export const figureAfter = (text: string, numbers: readonly Num[], at: number, vocabulary: FigureVocabulary): Figure | undefined => {
  const num = numbers.find(
    (candidate) =>
      candidate.start >= at &&
      text
        .slice(at, candidate.start)
        .replace(/^\s/u, "")
        .replace(/\p{Sc}$/u, "") === "",
  );
  return num === undefined ? undefined : figureStart(text, num, vocabulary);
};

/** One slip for each place: two readings of one sentence may find the same mistake. */
export const uniqueSlips = (slips: readonly FigureSlip[]): FigureSlip[] =>
  slips.filter((slip, index) => slips.findIndex((other) => other.offset === slip.offset) === index);
