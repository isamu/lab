import { charLength, proseText } from "../measure.ts";
import type { Detector, DetectorOptions, Finding, ProseDocument, Sentence } from "../plugin.ts";
import { isWithinAny, quotedIn } from "../quoted-span.ts";

// 文ごとの読点の数のばらつき。人の文は短い文に 0 個、長い文に 3 個と散るが、生成文はどの文にも 1〜2 個を置く。
// 数のばらつきは平均とともに大きくなる（ポアソンなら分散 = 平均）ので、変動係数ではなく分散 ÷ 平均で比べる。

const DEFAULT_MIN_SENTENCES = 20;
/** これより短い文（はい、そう。）は読点を置く余地が無いので数えない。 */
const MIN_SENTENCE_CHARS = 10;
const PERCENT = 100;
const TOUTEN = /[、，]/gu;

/** 地の文の文：段落の文のうち、別の言語の文と、短すぎる文を除いたもの。箇条書きは段落に入らない。 */
const measuredSentences = (doc: Pick<ProseDocument, "paragraphs">): Sentence[] =>
  doc.paragraphs
    .flatMap((paragraph) => paragraph.sentences)
    .filter((sentence) => sentence.embeddedLanguage === undefined && charLength(sentence) >= MIN_SENTENCE_CHARS);

const toutenIn = (sentence: Sentence): number => {
  const quoted = quotedIn(sentence);
  return [...sentence.text.matchAll(TOUTEN)].filter((match) => {
    const start = sentence.span.start + match.index;
    return !isWithinAny(quoted, { start, end: start + 1 });
  }).length;
};

/** 測る文ごとの読点の数。「」『』の中は引いた人の言葉なので数えない。 */
export const toutenCounts = (doc: Pick<ProseDocument, "paragraphs">): number[] => measuredSentences(doc).map(toutenIn);

/** 分散 ÷ 平均。どの文にも読点が無い（平均 0）か、文が無ければ undefined。 */
export const commaDispersion = (counts: readonly number[]): number | undefined => {
  const mean = counts.reduce((sum, count) => sum + count, 0) / counts.length;
  if (counts.length === 0 || mean === 0) return undefined;
  const variance = counts.reduce((sum, count) => sum + (count - mean) ** 2, 0) / counts.length;
  return variance / mean;
};

const minimumSentences = (options: DetectorOptions): number => {
  const value = options.settings?.["min_sentences"];
  return typeof value === "number" ? value : DEFAULT_MIN_SENTENCES;
};

/** 分散 ÷ 平均（%）が limit を下回れば、文書に一つ。文が min_sentences より少ない文書は測らない。 */
export const toutenUniformity: Detector = (doc, options): Finding[] => {
  const sentences = measuredSentences(doc);
  if (sentences.length < minimumSentences(options)) return [];
  const counts = sentences.map(toutenIn);
  const dispersion = commaDispersion(counts);
  if (dispersion === undefined) return [];
  const spread = Math.round(dispersion * PERCENT);
  if (spread >= options.limit) return [];
  const first = sentences[0];
  const total = counts.reduce((sum, count) => sum + count, 0);
  return [
    {
      rule: "",
      severity: "info",
      line: 0,
      column: 0,
      quote: first === undefined ? "" : proseText(first),
      values: { count: spread, limit: options.limit, sentences: counts.length, touten: total, offset: first?.span.start ?? 0 },
    },
  ];
};
