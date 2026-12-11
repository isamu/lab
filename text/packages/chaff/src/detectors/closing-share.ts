import type { Finding, Lexicon, Sentence } from "../plugin.ts";
import { entryCloses, entryOpens } from "./lexicon-match.ts";

// 節や段落を閉じる文のうち、語彙表の語で閉じるものの割合を測る組み方。語はどれも語彙表が持つ。語彙表の group:
//   end    文の終わりの語（と思います、重要です）
//   open   文頭の語（I think）

const END = "end";
const OPEN = "open";
const PERCENT = 100;

/** 文が語彙表の語で始まるか終わるなら、当たった語。 */
export const closingPhraseIn = (sentence: Sentence, lexicon: Lexicon): string | undefined =>
  lexicon.find((entry) => (entry.group === OPEN ? entryOpens(sentence, entry) : entry.group === END && entryCloses(sentence, entry)))?.pattern;

/**
 * 語彙表の語で閉じる文の割合（%）が limit 以上なら、その文ごとに一つ。closers が minimum より少なければ測らない。
 * unit は閉じる文を数えた単位の名前（sections、paragraphs）で、メッセージの値の名前になる。
 */
export const closingShareFindings = (closers: readonly Sentence[], lexicon: Lexicon, limit: number, minimum: number, unit: string): Finding[] => {
  if (closers.length < minimum) return [];
  const hits = closers.flatMap((sentence) => {
    const matched = closingPhraseIn(sentence, lexicon);
    return matched === undefined ? [] : [{ sentence, matched }];
  });
  const share = Math.round((hits.length * PERCENT) / closers.length);
  if (hits.length === 0 || share < limit) return [];
  return hits.map((hit) => ({
    rule: "",
    severity: "info",
    line: 0,
    column: 0,
    quote: hit.sentence.text.trim(),
    values: { matched: hit.matched, count: hits.length, [unit]: closers.length, share, limit, offset: hit.sentence.span.start },
  }));
};
