// derived-figure-mismatch: a multiple written with the value it is of and the value it gives, in one sentence (「前年の200件の
// 2倍の400件」, "three times last year's 100, at 300", "300, three times last year's 100"), recomputed from the two values. Pure.
import { escapeRegExp } from "../orthography.ts";
import { endsWithWord, type Num } from "./part-share.ts";
import {
  disagreeingMultiple,
  figureAfter,
  figureStart,
  SEPARATOR,
  isComparable,
  sameUnit,
  shown,
  withEndingSuffix,
  withSuffix,
  wordLength,
  writtenOf,
  type Figure,
  type FigureSlip,
  type FigureVocabulary,
  uniqueSlips,
} from "./derived-figure.ts";

type Reading = { readonly text: string; readonly numbers: readonly Num[]; readonly vocabulary: FigureVocabulary };
/** A multiple as written ("2倍", "three times", "twice"): its value and the decimals written. */
type Multiple = { readonly start: number; readonly end: number; readonly value: number; readonly decimals: number };

const SHOWN_DECIMALS = 2;
const NUMBER_BEFORE = /[0-9０-９.,，．]$/u;

const figureAt = (reading: Reading, at: number): Figure | undefined => figureAfter(reading.text, reading.numbers, at, reading.vocabulary);

/** The number of a multiple at `at`: digits, or a number written as a word that no other number word or digit runs into. */
const countAt = (reading: Reading, at: number): { readonly value: number; readonly decimals: number; readonly end: number } | undefined => {
  const num = reading.numbers.find((candidate) => candidate.start === at);
  if (num !== undefined) return { value: num.value, decimals: num.decimals, end: num.end };
  const { text, vocabulary } = reading;
  const before = text.slice(0, at);
  if (NUMBER_BEFORE.test(before) || vocabulary.numberWords.some((word) => before.endsWith(word.pattern))) return undefined;
  const word = vocabulary.numberWords
    .filter((candidate) => wordLength(text.slice(at), [candidate.pattern]) === candidate.pattern.length)
    .toSorted((left, right) => right.pattern.length - left.pattern.length)[0];
  return word === undefined ? undefined : { value: word.weight, decimals: 0, end: at + word.pattern.length };
};

/** A multiple starting at `at` ("2倍", "three times", "twice"), not rough (「約2倍」, "about three times"). */
const multipleAt = (reading: Reading, at: number): Multiple | undefined => {
  const { text, vocabulary } = reading;
  const rough = vocabulary.approximates.filter((entry) => entry.position === "before").map((entry) => entry.pattern);
  if (endsWithWord(text.slice(0, at), rough) || /[A-Za-z]$/u.test(text.slice(0, at))) return undefined;
  const word = vocabulary.timesWords.find((candidate) => wordLength(text.slice(at), [candidate.pattern]) === candidate.pattern.length);
  if (word !== undefined) return { start: at, end: at + word.pattern.length, value: word.weight, decimals: 0 };
  const count = countAt(reading, at);
  const times = count === undefined ? 0 : wordLength(text.slice(count.end), vocabulary.times);
  return count === undefined || times === 0 ? undefined : { start: at, end: count.end + times, value: count.value, decimals: count.decimals };
};

const fillersEnd = (reading: Reading, at: number): number => {
  const length = wordLength(reading.text.slice(at), reading.vocabulary.fillers);
  return length === 0 ? at : fillersEnd(reading, at + length);
};

type Found = { readonly base: Figure; readonly result: Figure; readonly multiple: Multiple };

/** 「200件の2倍の400件」: the value, the multiple after it and the value the multiple gives. */
const baseFirst = (reading: Reading, base: Figure): Found | undefined => {
  const { text, vocabulary } = reading;
  const next = (rest: string): number => {
    const length = wordLength(rest, vocabulary.multipleOf);
    return length > 0 && multipleAt(reading, text.length - rest.length + length) !== undefined ? length : 0;
  };
  const read = withSuffix(text, base, next);
  const multiple = read === undefined ? undefined : multipleAt(reading, read.end);
  const linked = multiple === undefined ? 0 : wordLength(text.slice(multiple.end), vocabulary.multipleLinks);
  const result = read === undefined || multiple === undefined || linked === 0 ? undefined : figureAt(reading, multiple.end + linked);
  if (read === undefined || multiple === undefined || result === undefined) return undefined;
  return { base: read.figure, result: withEndingSuffix(text, result, read.figure.suffix), multiple };
};

/** The value the multiple is of, right after it and its fillers ("three times last year's 100"). */
const baseAfter = (reading: Reading, multiple: Multiple, shared: string): Figure | undefined => {
  const figure = figureAt(reading, fillersEnd(reading, multiple.end));
  return figure === undefined ? undefined : withEndingSuffix(reading.text, figure, shared);
};

/** "three times last year's 100, at 300": the multiple, the value it is of, then the value it gives. */
const multipleFirst = (reading: Reading, multiple: Multiple): Found | undefined => {
  const base = baseAfter(reading, multiple, "");
  const separated = base === undefined ? 0 : base.to + (SEPARATOR.exec(reading.text.slice(base.to))?.[0].length ?? 0);
  const linked = base === undefined ? 0 : wordLength(reading.text.slice(separated), reading.vocabulary.multipleLinks);
  const result = base === undefined || linked === 0 ? undefined : figureAt(reading, separated + linked);
  return base === undefined || result === undefined ? undefined : { base, result: withEndingSuffix(reading.text, result, base.suffix), multiple };
};

/** "300 units, three times last year's 100": the value, a comma, then the multiple and the value it is of. */
const resultFirst = (reading: Reading, result: Figure): Found | undefined => {
  const { text, vocabulary } = reading;
  const ending = withEndingSuffix(text, result, "");
  const comma = /^[,，、]\s?/u.exec(text.slice(ending.to))?.[0].length ?? 0;
  const at = ending.to + comma + wordLength(text.slice(ending.to + comma), vocabulary.multipleLinks);
  const space = /^\s/u.test(text.slice(at)) ? 1 : 0;
  const multiple = comma === 0 ? undefined : multipleAt(reading, at + space);
  const base = multiple === undefined ? undefined : baseAfter(reading, multiple, ending.suffix);
  return multiple === undefined || base === undefined ? undefined : { base, result: ending, multiple };
};

const timesShown = (vocabulary: FigureVocabulary): string => {
  const [word = ""] = vocabulary.times;
  return /^[A-Za-z]/u.test(word) ? ` ${word}` : word;
};

const slipOf = (reading: Reading, found: Found): FigureSlip[] => {
  const { text, vocabulary } = reading;
  const { base, result, multiple } = found;
  if (!sameUnit([base, result], vocabulary) || ![base, result].every((figure) => isComparable(text, figure, vocabulary))) return [];
  const computed = disagreeingMultiple(base, result, multiple);
  if (computed === undefined) return [];
  return [
    {
      offset: multiple.start,
      end: multiple.end,
      written: text.slice(multiple.start, multiple.end),
      first: writtenOf(text, base, vocabulary),
      second: writtenOf(text, result, vocabulary),
      computed: shown(computed, SHOWN_DECIMALS, { prefix: "", suffix: timesShown(vocabulary) }),
    },
  ];
};

/** The places a multiple may start: each number, and each word of a number or of a multiple. */
const startsIn = (reading: Reading): number[] => {
  const words = [...reading.vocabulary.numberWords, ...reading.vocabulary.timesWords].map((word) => word.pattern.toLowerCase());
  const lower = reading.text.toLowerCase();
  const wordStarts = words.flatMap((word) => [...lower.matchAll(new RegExp(escapeRegExp(word), "gu"))].map((match) => match.index));
  return [...new Set([...reading.numbers.map((num) => num.start), ...wordStarts])];
};

/** Every stated multiple in one sentence that its two values do not give. */
export const multipleSlips = (text: string, numbers: readonly Num[], vocabulary: FigureVocabulary): FigureSlip[] => {
  const reading: Reading = { text, numbers, vocabulary };
  const figures = numbers.flatMap((num) => figureStart(text, num, vocabulary) ?? []);
  const multiples = startsIn(reading).flatMap((at) => multipleAt(reading, at) ?? []);
  const found = [
    ...figures.flatMap((figure) => baseFirst(reading, figure) ?? []),
    ...multiples.flatMap((multiple) => multipleFirst(reading, multiple) ?? []),
    ...figures.flatMap((figure) => resultFirst(reading, figure) ?? []),
  ];
  return uniqueSlips(found.flatMap((one) => slipOf(reading, one)));
};
