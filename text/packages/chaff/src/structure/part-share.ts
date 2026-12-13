// part-share-mismatch: the deciding half. In one sentence, a whole ("200 respondents", 「200名のうち」), a part of it
// ("150", 「150名」) and the part's share in brackets ("(60%)") are read, and the share is compared with part ÷ whole.
// Every word (the marks of a whole, of a subset, of a rough figure, the words around a share) comes from the vocabulary.
import { escapeRegExp } from "../orthography.ts";

export type WholeMark = { readonly pattern: string; readonly side: "before" | "after" };
export type Approximate = { readonly pattern: string; readonly position: "before" | "after" };

export type ShareVocabulary = {
  /** before: the mark stands before the whole's number ("of 200"); after: right after its unit (「200名のうち」). */
  readonly wholeMarks: readonly WholeMark[];
  /** Words between a mark before and the number ("of the 200"). */
  readonly fillers: readonly string[];
  /** A whole with no number (「そのうち」, "of whom"): a part after it is a part of something else. */
  readonly subsets: readonly string[];
  /** Words in the bracket before the share (「全体の」) and after it ("of the total"). */
  readonly leads: readonly string[];
  readonly tails: readonly string[];
  /** Words after a share that stands before its part (「60%にあたる150名」). */
  readonly shareLeads: readonly string[];
  readonly percents: readonly string[];
  readonly approximates: readonly Approximate[];
  readonly yearUnits: readonly string[];
};

export type ShareSlip = {
  readonly offset: number;
  readonly end: number;
  readonly part: string;
  readonly whole: string;
  readonly written: string;
  readonly computed: number;
};

export type Num = { readonly start: number; readonly end: number; readonly raw: string; readonly value: number; readonly decimals: number };
type Whole = Num & { readonly markStart: number; readonly markEnd: number; readonly unit: string; readonly side: WholeMark["side"]; readonly rough: boolean };
type Share = { readonly num: Num; readonly end: number };

const PERCENT_ALL = 100;
const DECIMAL_BASE = 10;
const EPSILON = 1e-9;
const NUMBER_RUN = /[0-9０-９]+(?:[,，.．][0-9０-９]+)*/gu;
const WELL_FORMED = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/u;
/** A number glued to a word, a time, a sign or a decimal point before it is not a count ("v2", "10:30", "-5"). */
const GLUED_BEFORE = /[.,，．:A-Za-z-]/u;
const YEAR_LIKE = /^(?:1[89]|2[01])\d{2}$/u;
const UNIT_AFTER = /^([^\s0-9０-９.,，．、。・/／()（）%％]{0,3})/u;
const NOUN_AFTER = /^\s+([A-Za-z][A-Za-z-]*)/u;
const OPEN = /^\s?[(（]\s?/u;
const CLOSE = /^\s?[)）]/u;
const SLASH = /^\s?[/／]\s?/u;
const NO_CHAIN = /^\s?[/／0-9０-９]/u;
const SLASH_UNIT = /^[^\s0-9０-９()（）/／]{0,3}/u;

/** Whether the share written differs from part ÷ whole by a step of its last digit or more (rounded down, to nearest or up agree). */
export const shareDiffers = (part: number, whole: number, share: number, decimals: number): boolean => {
  if (![part, whole, share].every(Number.isFinite) || whole <= 0 || part < 0 || part > whole || share > PERCENT_ALL) return false;
  return Math.abs((part / whole) * PERCENT_ALL - share) >= DECIMAL_BASE ** -decimals - EPSILON;
};

const numberAt = (text: string, index: number, raw: string): Num[] => {
  const plain = raw.normalize("NFKC");
  const formed = WELL_FORMED.exec(plain);
  if (formed === null || GLUED_BEFORE.test(text.charAt(index - 1))) return [];
  return [{ start: index, end: index + raw.length, raw, value: Number(plain.replaceAll(",", "")), decimals: formed[1]?.length ?? 0 }];
};

export const numbersIn = (text: string): Num[] => [...text.matchAll(NUMBER_RUN)].flatMap((match) => numberAt(text, match.index, match[0]));

export const alternation = (words: readonly string[]): string =>
  [...words]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join("|");

const isLatin = (word: string): boolean => /^[A-Za-z]/u.test(word);

/** A sticky reading of one of the words at the start of text, or "" when none is there (an empty list reads nothing). */
export const wordAt = (text: string, words: readonly string[]): string => {
  if (words.length === 0) return "";
  const pattern = new RegExp(`^(?:${alternation(words)})${words.some(isLatin) ? "(?![A-Za-z])" : ""}`, "iu");
  return pattern.exec(text)?.[0] ?? "";
};

export const endsWithWord = (text: string, words: readonly string[]): boolean =>
  words.length > 0 && new RegExp(`(?:^|[^A-Za-z])(?:${alternation(words)})\\s?$`, "iu").test(text);

const approximatesAt = (vocabulary: ShareVocabulary, position: Approximate["position"]): string[] =>
  vocabulary.approximates.filter((entry) => entry.position === position).map((entry) => entry.pattern);

/** The share in brackets at from ("(60%)", 「（全体の60%）」): the number and where the bracket closes. */
const bracketShareAt = (text: string, from: number, numbers: readonly Num[], vocabulary: ShareVocabulary): Share | undefined => {
  const open = OPEN.exec(text.slice(from));
  if (open === null) return undefined;
  const leadEnd = from + open[0].length + wordAt(text.slice(from + open[0].length), vocabulary.leads).length;
  const num = numbers.find((candidate) => candidate.start === leadEnd);
  const percent = num === undefined ? "" : wordAt(text.slice(num.end).replace(/^\s/u, ""), vocabulary.percents);
  if (num === undefined || percent === "") return undefined;
  const percentEnd = num.end + (text.slice(num.end).startsWith(" ") ? 1 : 0) + percent.length;
  const tailText = text.slice(percentEnd);
  const tail = wordAt(tailText.replace(/^\s/u, ""), vocabulary.tails);
  const tailEnd = tail === "" ? percentEnd : percentEnd + tailText.indexOf(tail) + tail.length;
  const close = CLOSE.exec(text.slice(tailEnd));
  return close === null ? undefined : { num, end: tailEnd + close[0].length };
};

const wholeAfter = (text: string, num: Num, vocabulary: ShareVocabulary): Whole | undefined => {
  const marks = vocabulary.wholeMarks.filter((mark) => mark.side === "after").map((mark) => mark.pattern);
  const rest = text.slice(num.end);
  const unit = UNIT_AFTER.exec(rest)?.[1] ?? "";
  const candidates = [...Array(unit.length + 1).keys()].map((length) => ({ unit: rest.slice(0, length), mark: wordAt(rest.slice(length), marks) }));
  const found = candidates.find((candidate) => candidate.mark !== "");
  if (found === undefined) return undefined;
  const markStart = num.end + found.unit.length;
  const isYear = vocabulary.yearUnits.includes(found.unit) && YEAR_LIKE.test(num.raw);
  const rough =
    endsWithWord(text.slice(0, num.start), approximatesAt(vocabulary, "before")) ||
    approximatesAt(vocabulary, "after").some((word) => found.unit.includes(word));
  return isYear ? undefined : { ...num, markStart, markEnd: markStart + found.mark.length, unit: found.unit, side: "after", rough };
};

const wholeBefore = (text: string, num: Num, vocabulary: ShareVocabulary): Whole | undefined => {
  const marks = vocabulary.wholeMarks.filter((mark) => mark.side === "before").map((mark) => mark.pattern);
  if (marks.length === 0) return undefined;
  const fillers = vocabulary.fillers.length === 0 ? "" : `(?:(?:${alternation(vocabulary.fillers)})\\s+)?`;
  const approximate = alternation(approximatesAt(vocabulary, "before"));
  const before = new RegExp(`(?:^|[^A-Za-z])((?:${alternation(marks)})\\s+${fillers}((?:${approximate})\\s+)?)$`, "iu").exec(text.slice(0, num.start));
  if (before?.[1] === undefined || YEAR_LIKE.test(num.raw)) return undefined;
  const noun = NOUN_AFTER.exec(text.slice(num.end));
  const unit = noun?.[1] ?? "";
  const markStart = num.start - before[1].length;
  const rough = before[2] !== undefined;
  return { ...num, end: num.end + (noun?.[0].length ?? 0), markStart, markEnd: markStart + before[1].length, unit, side: "before", rough };
};

const wholesIn = (text: string, numbers: readonly Num[], vocabulary: ShareVocabulary): Whole[] =>
  numbers.flatMap((num) => wholeAfter(text, num, vocabulary) ?? wholeBefore(text, num, vocabulary) ?? []);

/** Where a subset mark stands outside every whole's own mark (「のうち」 holds 「うち」). */
const subsetsIn = (text: string, wholes: readonly Whole[], vocabulary: ShareVocabulary): number[] => {
  if (vocabulary.subsets.length === 0) return [];
  const latin = vocabulary.subsets.some(isLatin) ? "\\b" : "";
  const pattern = new RegExp(`${latin}(?:${alternation(vocabulary.subsets)})${latin}`, "giu");
  return [...text.matchAll(pattern)].map((match) => match.index).filter((at) => !wholes.some((whole) => whole.markStart <= at && at < whole.markEnd));
};

/** The whole a number after it belongs to: the last whole before it, with no subset mark or other whole between. */
const wholeOf = (num: Num, wholes: readonly Whole[], subsets: readonly number[]): Whole | undefined => {
  const whole = wholes.filter((candidate) => candidate.end <= num.start).at(-1);
  if (whole === undefined || subsets.some((at) => whole.end <= at && at < num.start)) return undefined;
  return whole;
};

const unitEnd = (text: string, num: Num, whole: Whole): number | undefined => {
  const rest = text.slice(num.end);
  if (whole.side === "after") return rest.startsWith(whole.unit) ? num.end + whole.unit.length : undefined;
  const noun = NOUN_AFTER.exec(rest);
  return noun !== null && noun[1]?.toLowerCase() === whole.unit.toLowerCase() ? num.end + noun[0].length : num.end;
};

/** A share standing before its part: 「60%にあたる150名」. */
const leadingShare = (text: string, num: Num, numbers: readonly Num[], vocabulary: ShareVocabulary): Num | undefined =>
  numbers.find((share) => {
    const between = text.slice(share.end, num.start).replace(/^\s/u, "");
    const percent = wordAt(between, vocabulary.percents);
    const lead = percent === "" ? "" : wordAt(between.slice(percent.length), vocabulary.shareLeads);
    return lead !== "" && between.slice(percent.length + lead.length).trim() === "" && share.end < num.start;
  });

type Reading = { readonly text: string; readonly numbers: readonly Num[]; readonly vocabulary: ShareVocabulary };

const isRough = (reading: Reading, num: Num): boolean => endsWithWord(reading.text.slice(0, num.start), approximatesAt(reading.vocabulary, "before"));

const slipOf = (part: Num, whole: Num, share: Num): ShareSlip[] =>
  shareDiffers(part.value, whole.value, share.value, share.decimals)
    ? [{ offset: share.start, end: share.end, part: part.raw, whole: whole.raw, written: share.raw, computed: (part.value / whole.value) * PERCENT_ALL }]
    : [];

const partAfter = (reading: Reading, num: Num, wholes: readonly Whole[], subsets: readonly number[]): ShareSlip[] => {
  const whole = wholeOf(num, wholes, subsets);
  if (whole === undefined || whole.rough || isRough(reading, num)) return [];
  const end = unitEnd(reading.text, num, whole);
  const bracket = end === undefined ? undefined : bracketShareAt(reading.text, end, reading.numbers, reading.vocabulary);
  const share = bracket?.num ?? (end === undefined ? undefined : leadingShare(reading.text, num, reading.numbers, reading.vocabulary));
  return share === undefined || (bracket === undefined && isRough(reading, share)) ? [] : slipOf(num, whole, share);
};

/** A capitalised word right before the number ("Step 2 of 5", "Version 2 of 3") makes it a position, not a count. */
const CAPITALISED = /^[A-Z][A-Za-z]*$/u;

const afterNamedPosition = (text: string, start: number): boolean => {
  const before = text.slice(0, start);
  return before.trimEnd() !== before && CAPITALISED.test(before.trimEnd().split(/\s/u).at(-1) ?? "");
};

/** "150 of the 200 respondents (60%)": the part right before a mark that stands before its whole. */
const partBefore = (reading: Reading, whole: Whole): ShareSlip[] => {
  if (whole.side !== "before" || whole.rough) return [];
  const part = reading.numbers.find((num) => num.end < whole.markStart && reading.text.slice(num.end, whole.markStart).trim() === "");
  const bracket = bracketShareAt(reading.text, whole.end, reading.numbers, reading.vocabulary);
  if (part === undefined || bracket === undefined || isRough(reading, part)) return [];
  return afterNamedPosition(reading.text, part.start) ? [] : slipOf(part, whole, bracket.num);
};

/** 「150/200問（60%）」 and 「60%（150/200）」. */
const slashShares = (reading: Reading, num: Num): ShareSlip[] => {
  const { text, numbers, vocabulary } = reading;
  const slash = SLASH.exec(text.slice(num.end));
  const whole = slash === null ? undefined : numbers.find((candidate) => candidate.start === num.end + slash[0].length);
  if (whole === undefined || NO_CHAIN.test(text.slice(whole.end)) || /[/／]\s?$/u.test(text.slice(0, num.start))) return [];
  const after = whole.end + (SLASH_UNIT.exec(text.slice(whole.end))?.[0].length ?? 0);
  const share = bracketShareAt(text, after, numbers, vocabulary)?.num ?? bracketShareAt(text, whole.end, numbers, vocabulary)?.num;
  const found = share ?? numbers.find((candidate) => wrapsSlash(text, candidate, num, whole, vocabulary));
  return found === undefined ? [] : slipOf(num, whole, found);
};

const percentLength = (text: string, num: Num, vocabulary: ShareVocabulary): number => {
  const space = text.slice(num.end).startsWith(" ") ? 1 : 0;
  const percent = wordAt(text.slice(num.end + space), vocabulary.percents);
  return percent === "" ? 0 : space + percent.length;
};

/** 「60%（150/200）」: a share whose bracket holds exactly the part over the whole. */
const wrapsSlash = (text: string, share: Num, part: Num, whole: Num, vocabulary: ShareVocabulary): boolean => {
  const length = percentLength(text, share, vocabulary);
  if (length === 0 || share.end > part.start) return false;
  const open = OPEN.exec(text.slice(share.end + length));
  return open !== null && share.end + length + open[0].length === part.start && CLOSE.test(text.slice(whole.end));
};

/** Every share in one sentence that differs from its part over its whole. start is the sentence's offset in the source. */
export const partShareSlips = (text: string, start: number, vocabulary: ShareVocabulary): ShareSlip[] => {
  const numbers = numbersIn(text);
  const wholes = wholesIn(text, numbers, vocabulary);
  const subsets = subsetsIn(text, wholes, vocabulary);
  const reading: Reading = { text, numbers, vocabulary };
  const slips = [
    ...numbers.flatMap((num) => partAfter(reading, num, wholes, subsets)),
    ...wholes.flatMap((whole) => partBefore(reading, whole)),
    ...numbers.flatMap((num) => slashShares(reading, num)),
  ];
  const unique = slips.filter((slip, index) => slips.findIndex((other) => other.offset === slip.offset) === index);
  return unique.map((slip) => ({ ...slip, offset: slip.offset + start, end: slip.end + start }));
};
