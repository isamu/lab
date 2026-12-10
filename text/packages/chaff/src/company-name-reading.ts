import type { CompanyMention } from "./company-names.ts";

// 会社の名前の、同じ読みの漢字一字違い（株式会社こもれび電機 と 株式会社こもれび電器、みなと精機 と みなと精器）。読みは品詞解析が言う。

/** source の上の範囲をちょうど覆う語の読み。覆えないか読めない語があれば無い。 */
export type SpanReading = (start: number, end: number) => string | undefined;

const HAN = /^\p{Script=Han}$/u;

/** 名前の部分が source のどこから始まるか。 */
export const baseStartOf = (mention: CompanyMention): number =>
  mention.position === "after" ? mention.offset : mention.offset + mention.surface.length - mention.base.length;

/** at の字を含む漢字の続きの、字の位置の範囲。 */
const kanjiRunAt = (chars: readonly string[], at: number): { readonly from: number; readonly to: number } => {
  const isHanAt = (index: number): boolean => HAN.test(chars[index] ?? "");
  const from = chars.findLastIndex((_char, index) => index < at && !isHanAt(index)) + 1;
  const end = chars.findIndex((_char, index) => index > at && !isHanAt(index));
  return { from, to: end < 0 ? chars.length : end };
};

/** 漢字の続きの読み。字の位置を source の上の位置に直して読む。 */
const runReading = (mention: CompanyMention, chars: readonly string[], run: { readonly from: number; readonly to: number }, readingOf: SpanReading) => {
  const start = baseStartOf(mention) + chars.slice(0, run.from).join("").length;
  return readingOf(start, start + chars.slice(run.from, run.to).join("").length);
};

/**
 * 二つの名前の部分が、漢字一字だけ違い、その字を含む漢字の語の読みが同じか（電機 と 電器 は デンキ）。名前に漢字でない字（かなや
 * 英字の頭）があるときだけ見る。漢字だけの名前（日本電気 と 日本電機）は、ふつうの語の組で別の会社のことがある。
 */
export const isKanjiReadingSlip = (left: CompanyMention, right: CompanyMention, readingOf: SpanReading): boolean => {
  const [leftChars, rightChars] = [[...left.base], [...right.base]];
  if (leftChars.length !== rightChars.length || leftChars.every((char) => HAN.test(char))) return false;
  const differing = leftChars.flatMap((char, index) => (char === rightChars[index] ? [] : [index]));
  const [at] = differing;
  if (at === undefined || differing.length !== 1 || !HAN.test(leftChars[at] ?? "") || !HAN.test(rightChars[at] ?? "")) return false;
  const run = kanjiRunAt(leftChars, at);
  const leftReading = runReading(left, leftChars, run, readingOf);
  return leftReading !== undefined && leftReading === runReading(right, rightChars, run, readingOf);
};
