import type { StructureIssue } from "./issues.ts";
import { NO_UNIT } from "./bare-numbers.ts";
import { NUMBER, overlapsAny, valueOf } from "./counted-amounts.ts";
import { CENTS, MIN_PARTS, isTotalGap, nearRuns, phraseSpans, sumOf } from "./prose-total.ts";
import { shownTotal, type Amount } from "./total.ts";

/**
 * 文の中で、合計の語のすぐ前に並べた、別々のものの数（"30 new features, 12 revisions and 8 notes, for a total of 48 items"）。
 * 数に助数詞が無く、並びの語（listed-count-joiner）でつないだ並びだけを内訳と読む。"3 sessions of 2 hours" のような積は並びでないので読まない。
 * 合計は、足せる助数詞（summed-counter）の付いた数か、単位の無い数。金額や時間や重さの付いた数は、内訳にも合計にもしない。
 */
export type ListedCountWords = {
  readonly totals: readonly string[];
  readonly joiners: readonly string[];
  readonly partials: readonly string[];
  /** 合計に付いてよい助数詞の組（item、person）。 */
  readonly counterUnits: readonly string[];
};

type Span = { readonly start: number; readonly end: number };

/** 数のあとに書く、数えたものの名前の語の数の上限（"new feature requests"）。 */
const MAX_NOUN_WORDS = 3;
const WORD = String.raw`\p{L}[\p{L}'’-]*`;
const NOUN = String.raw`\s+${WORD}(?:\s+${WORD}){0,${String(MAX_NOUN_WORDS - 1)}}`;
/** 並びの最後の数から合計の語まで: 名前と、読点一つと、合計の語の前に置く語一つまで（", for a total of"）。 */
const LIST_TAIL = new RegExp(String.raw`^${NOUN},?(?:\s+${WORD})?\s*$`, "u");
/** 単位の無い合計の数のすぐ後ろ: 文の終わりか区切り。 */
const ENDS_TOTAL = /^\s*(?:[.,;:!?)）]|$)/u;

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

const numbersIn = (source: string, start: number, end: number): Amount[] =>
  [...source.slice(start, end).matchAll(NUMBER)].map((match) => ({
    offset: start + match.index,
    end: start + match.index + match[0].length,
    value: valueOf(match[0]),
    unit: NO_UNIT,
  }));

/** 合計の語のすぐ後ろの数。足せる助数詞の付いた数か、単位も名前も付かない数だけ。 */
const totalAfter = (source: string, marker: Span, sentenceEnd: number, amounts: readonly Amount[], counterUnits: readonly string[]): Amount | undefined => {
  const number = numbersIn(source, marker.end, sentenceEnd)[0];
  if (number === undefined || !isTotalGap(source.slice(marker.end, number.offset))) return undefined;
  const known = amounts.find((amount) => number.offset < amount.end && amount.offset < number.end);
  if (known !== undefined) return known.offset === number.offset && counterUnits.includes(known.unit) ? known : undefined;
  return ENDS_TOTAL.test(source.slice(number.end, sentenceEnd)) ? number : undefined;
};

/** 合計の語のすぐ前で終わる、並びの語でつないだ数の並び。どれかが単位の付いた量なら読まない。 */
const listBefore = (source: string, from: number, marker: Span, amounts: readonly Amount[], joined: RegExp): Amount[] => {
  const numbers = numbersIn(source, from, marker.start);
  const last = numbers.at(-1);
  if (last === undefined || !LIST_TAIL.test(source.slice(last.end, marker.start))) return [];
  const broken = numbers.findLastIndex((number, index) => {
    const next = numbers[index + 1];
    return next !== undefined && !joined.test(source.slice(number.end, next.offset));
  });
  const list = numbers.slice(broken + 1);
  return list.some((number) => overlapsAny(number.offset, number.end, amounts)) ? [] : list;
};

const compared = (source: string, total: Amount, parts: readonly Amount[]): StructureIssue[] => {
  const values = parts.map((part) => Math.round(part.value * CENTS));
  const written = Math.round(total.value * CENTS);
  if (nearRuns(values, true).some((run) => sumOf(run) === written)) return [];
  return [{ offset: total.offset, values: shownTotal(source, total, sumOf(values)) }];
};

/** 文ごとに、合計の語のすぐ前に並べた数の和と合わない合計。amounts は単位の付いた量のすべて（金額、時間、重さ、助数詞の数）。 */
export const listedCountMismatches = (source: string, sentences: readonly Span[], amounts: readonly Amount[], words: ListedCountWords): StructureIssue[] => {
  if (words.joiners.length === 0) return [];
  const joined = new RegExp(`^${NOUN}(?:${words.joiners.map(escaped).join("|")})$`, "u");
  return sentences.flatMap((sentence) => {
    const markers = phraseSpans(source.slice(sentence.start, sentence.end), sentence.start, words.totals);
    return markers.flatMap((marker, index) => {
      const total = totalAfter(source, marker, sentence.end, amounts, words.counterUnits);
      if (total === undefined) return [];
      const from = markers[index - 1]?.end ?? sentence.start;
      const parts = listBefore(source, from, marker, amounts, joined);
      const first = parts[0];
      if (first === undefined || parts.length < MIN_PARTS) return [];
      if (phraseSpans(source.slice(from, first.offset), from, words.partials).length > 0) return [];
      return compared(source, total, parts);
    });
  });
};
