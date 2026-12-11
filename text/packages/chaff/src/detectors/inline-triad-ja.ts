// inline-triad in Japanese: three short adjective / adverb phrases strung on 「、」 alone (速く、安く、確実に届けます).
// Pure. An item is read from the tagger's part of speech, so a run of nouns (東京、大阪、名古屋; りんご、みかん、ぶどう)
// is never one: only an adjective, an adverb, or a noun made adverbial (確実に, 正確で) counts. The words that open a
// sentence rather than an item (まず、また、実際に) come from the word list's head group.
import type { Sentence, Token } from "../plugin.ts";
import type { Triad, TriadWords } from "./inline-triad.ts";

const COMMAS = new Set(["、", "，"]);
const THREE = 3;
/** 形容動詞の連用形と、副詞を作る「に」（確実に、手軽に）。格助詞の「に」（駅に）は ADP に読まれる。 */
const ADVERBIAL_NI = "に";
/** 繋ぎの「で」（正確で、シンプルで）。場所の「で」（駅で）は ADP に読まれる。 */
const COPULA = "だ";

type Segment = readonly Token[];

/** 項目一つ分の語の数：形容詞か副詞なら 1、体言＋に／で なら 2、項目でなければ 0。 */
const unitAt = (tokens: Segment, at: number): number => {
  const token = tokens[at];
  if (token === undefined) return 0;
  if (token.pos === "ADJ" || token.pos === "ADV") return 1;
  const next = tokens[at + 1];
  if (token.pos !== "NOUN" || next === undefined) return 0;
  const adverbial = (next.pos === "PART" && next.surface === ADVERBIAL_NI) || (next.pos === "AUX" && next.lemma === COPULA);
  return adverbial ? 2 : 0;
};

const surfaceOf = (tokens: Segment): string => tokens.map((token) => token.surface).join("");

/** 項目が文を開く語（まず、また、実際に）でないか。 */
const isItemWord = (tokens: Segment, words: TriadWords): boolean => !words.heads.has(surfaceOf(tokens));

/** 区切りの間が項目ちょうど一つ（安く、／確実に、）。 */
const isExactItem = (segment: Segment, words: TriadWords): boolean => segment.length > 0 && unitAt(segment, 0) === segment.length && isItemWord(segment, words);

/** 区切りの前の部分が項目で終わる（商品を速く、）。項目の語を返す。 */
const endingItem = (segment: Segment, words: TriadWords): Segment | undefined =>
  [2, 1].map((size) => segment.slice(-size)).find((tail) => tail.length > 0 && unitAt(tail, 0) === tail.length && isItemWord(tail, words));

/** 区切りの後ろの部分が項目で始まる（確実に届けます。）。 */
const startingItem = (segment: Segment, words: TriadWords): Segment | undefined => {
  const size = unitAt(segment, 0);
  const head = segment.slice(0, size);
  return size > 0 && isItemWord(head, words) ? head : undefined;
};

const segmentsOf = (tokens: readonly Token[]): Segment[] =>
  tokens.reduce<Token[][]>(
    (segments, token) => {
      if (COMMAS.has(token.surface)) return [...segments, []];
      segments.at(-1)?.push(token);
      return segments;
    },
    [[]],
  );

/** 同じ語の繰り返し（よし、よし、よし）は強めであって三つの項目ではない。 */
const repeatsOneWord = (items: readonly Segment[]): boolean => new Set(items.map(surfaceOf)).size < items.length;

/** 三つより長い並び（速く、安く、確実に、丁寧に）の一部か。 */
const isLongerRun = (segments: readonly Segment[], at: number, words: TriadWords): boolean => {
  const [before, first, last, after] = [segments[at - 1], segments[at], segments[at + 2], segments[at + THREE]];
  const longerBefore = before !== undefined && first !== undefined && isExactItem(first, words) && endingItem(before, words) !== undefined;
  const longerAfter = after !== undefined && last !== undefined && isExactItem(last, words) && startingItem(after, words) !== undefined;
  return longerBefore || longerAfter;
};

const triadAt = (segments: readonly Segment[], at: number, words: TriadWords): Triad | undefined => {
  const [first, middle, last] = segments.slice(at, at + THREE);
  if (first === undefined || middle === undefined || last === undefined || !isExactItem(middle, words)) return undefined;
  const opening = endingItem(first, words);
  const closing = startingItem(last, words);
  if (opening === undefined || closing === undefined || isLongerRun(segments, at, words) || repeatsOneWord([opening, middle, closing])) return undefined;
  const [start, end] = [opening[0]?.span.start, closing.at(-1)?.span.end];
  if (start === undefined || end === undefined) return undefined;
  return { start, end, matched: [opening, middle, closing].map(surfaceOf).join("、") };
};

/** 文の中の、「、」だけでつないだ形容詞・副詞の三つ組。位置は文の中の字の位置。 */
export const japaneseTriads = (sentence: Sentence, words: TriadWords): Triad[] => {
  const segments = segmentsOf(sentence.tokens ?? []);
  return segments.flatMap((_segment, at) => {
    const triad = triadAt(segments, at, words);
    return triad === undefined ? [] : [triad];
  });
};
