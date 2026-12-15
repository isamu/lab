import { charLength, lengthOf, proseText } from "../measure.ts";
import { contractionExtraWords } from "../contraction-words.ts";
import type { Detector, DetectorOptions, Finding, LengthUnit, Paragraph, ProseDocument, Section, Sentence, Span } from "../plugin.ts";
import { dateStampIndexes, stampCandidates } from "../date-stamp.ts";
import { inDocumentOrder } from "../structure/issues.ts";
import { preambleParagraphs } from "../preamble-paragraphs.ts";
import { isTooLongParagraph, labelledBlocks, lostLineBreaks, opensWithFusedHeading } from "../paragraph-length.ts";
import { bodySectionOf, hasOnlyMatterHeadings } from "../body-section.ts";
import { opensWithDateline } from "../news-dateline.ts";
import { threeShare } from "../rule-of-three.ts";
import { isInterview, sectionLevels } from "../section-levels.ts";
import { listingChars } from "../section-listing.ts";
import { codeFences, type CodeFence } from "./code-fences.ts";

/**
 * ばらつきは変動係数（標準偏差 ÷ 平均）で測る。
 *
 * 標準偏差そのものを見ると、長い文書ほど大きくなって閾値が効かない。
 * 平均で割ると長さに依らなくなり、「揃いすぎ」と「ばらつきすぎ」を同じ尺度で言える。
 */
export const coefficientOfVariation = (values: readonly number[]): number | undefined => {
  if (values.length < 2) return undefined;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  if (mean === 0) return undefined;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
};

/** 変動係数は 0..1 では読めないので、パーセントの整数にして閾値と突き合わせる。 */
const PERCENT = 100;

const asPercent = (value: number): number => Math.round(value * PERCENT);

/**
 * 揃いすぎを測るのに要る、値の数の下限（rule の options）。値が少ないと変動係数は偶然で小さく出る。
 * 人の書いた記事では、指摘が節や段落の少ない文書に偏っていた。
 */
const minimumCount = (options: DetectorOptions, name: string, fallback: number): number => {
  const value = options.settings?.[name];
  return typeof value === "number" ? value : fallback;
};

const DEFAULT_MIN_SECTIONS = 5;
const DEFAULT_MIN_PARAGRAPHS = 9;

const uniformity = (doc: ProseDocument, values: readonly number[], span: { start: number }, limit: number, rule: string): Finding[] => {
  const cv = coefficientOfVariation(values);
  if (cv === undefined || asPercent(cv) >= limit) return [];
  return [
    {
      rule,
      severity: "info",
      line: 0,
      column: 0,
      quote: doc.source.slice(span.start, span.start + 80).trim(),
      values: { count: values.length, variance: asPercent(cv), limit, offset: span.start },
    },
  ];
};

/**
 * 段落の長さを測る文の長さ。語で数えるときは、短縮形を展開した語数で数える（don't は do not の 2 語）。
 * contraction-consistency に従って Don't を Do not に直しただけで段落の指摘が出たり消えたりしないように。
 */
const sentenceSize = (sentence: Sentence, unit: LengthUnit): number =>
  lengthOf(sentence, unit) + (unit === "word" ? contractionExtraWords(proseText(sentence)) : 0);

type Block = { readonly start: number; readonly sentences: readonly Sentence[] };

/**
 * 段落の中の、長さを測る文の組と、その頭の位置（最初の組は段落の頭）。見出しが本文に溶けた段落や、文どうしが空白なしでつながった段落（改行の落ちた文書）は測らない。
 * 【】の見出しや段落番号だけの行で段落を割る。
 */
const measuredBlocks = (doc: ProseDocument, paragraph: Paragraph): Block[] => {
  const text = doc.source.slice(paragraph.span.start, paragraph.span.end);
  if (opensWithFusedHeading(text) || lostLineBreaks(paragraph.sentences)) return [];
  return labelledBlocks(text, paragraph.span.start, paragraph.sentences).map((sentences, index) => ({
    start: index === 0 ? paragraph.span.start : (sentences[0]?.span.start ?? paragraph.span.start),
    sentences,
  }));
};

/** 1 段落に文を詰めすぎると、読み手はどこで息継ぎしていいか分からなくなる。 */
export const paragraphLength: Detector = (doc, options): Finding[] =>
  doc.paragraphs
    .flatMap((paragraph) => measuredBlocks(doc, paragraph))
    .filter((block) =>
      isTooLongParagraph(
        block.sentences.map((sentence) => sentenceSize(sentence, doc.lengthUnit)),
        options.limit,
        options.fullSentence,
      ),
    )
    .map((block) => ({
      rule: "max-paragraph-length",
      severity: "warning",
      line: 0,
      column: 0,
      quote: doc.source.slice(block.start, block.start + 80).trim(),
      values: { count: block.sentences.length, limit: options.limit, offset: block.start },
    }));

const charsOf = (paragraph: Paragraph): number => paragraph.sentences.reduce((sum, sentence) => sum + charLength(sentence), 0);

/** 段落の長さが揃いすぎている。人が書くと、言いたいことの重さで段落の長さは揺れる。 */
export const paragraphVariance: Detector = (doc, options): Finding[] => {
  const lengths = doc.paragraphs.map(charsOf).filter((length) => length > 0);
  const first = doc.paragraphs[0];
  if (first === undefined || lengths.length < minimumCount(options, "min_paragraphs", DEFAULT_MIN_PARAGRAPHS)) return [];
  return uniformity(doc, lengths, first.span, options.limit, "paragraph-length-variance");
};

/** A section's size as a reader sees it: its sentences, and the code listings they leave out. */
const sectionChars =
  (fences: readonly CodeFence[]) =>
  (section: Section): number =>
    section.sentences.reduce((sum, sentence) => sum + charLength(sentence), 0) + listingChars(fences, section.span);

const isEven = (lengths: readonly number[], least: number, limit: number): boolean => {
  const cv = lengths.length < least ? undefined : coefficientOfVariation(lengths);
  return cv !== undefined && asPercent(cv) < limit;
};

/**
 * 節の長さが揃いすぎている。見出しごとに機械的に埋めた文書で起きる。
 * 節を一つずつ数えて揃っていても、読み手が並べて比べる節（小見出しを含めた節どうし、まとめ見出しの下の小見出しどうし）でも
 * 揃っていなければ指摘しない。短い小見出しが 4 つあるだけで、揃った節が 4 つあるように見えるから。
 */
export const sectionUniformity: Detector = (doc, options): Finding[] => {
  const marks = (doc.lexicons["interviewer-mark"] ?? []).map((entry) => entry.pattern);
  const starts = doc.paragraphs.map((paragraph) => paragraph.span.start);
  if (isInterview(doc.source, doc.sections, starts, marks)) return [];
  const least = minimumCount(options, "min_sections", DEFAULT_MIN_SECTIONS);
  const size = sectionChars(codeFences(doc.source));
  const lengths = doc.sections.map(size).filter((length) => length > 0);
  const first = doc.sections[0];
  if (first === undefined || lengths.length < least) return [];
  const compared = sectionLevels(doc.sections, size).some((level) => isEven(level.lengths, least, options.limit));
  return compared ? uniformity(doc, lengths, first.span, options.limit, "section-length-uniformity") : [];
};

/**
 * 3 項目の箇条書きばかりになっている。
 * 3 つ並べると収まりがよいので、言いたいことが 2 つでも 4 つでも 3 つにされる。
 */
export const ruleOfThree: Detector = (doc, options): Finding[] => {
  const openWords = (doc.lexicons["list-continues"] ?? []).map((entry) => entry.pattern);
  const sentenceStarts = doc.sentences.map((sentence) => sentence.span.start);
  const found = threeShare(doc.source, doc.lists, openWords, options.limit, sentenceStarts);
  if (found === undefined) return [];
  return [
    {
      rule: "rule-of-three",
      severity: "info",
      line: 0,
      column: 0,
      quote: doc.source.slice(found.first.span.start, found.first.span.start + 80).trim(),
      values: { count: found.count, total: found.total, share: found.share, limit: options.limit, offset: found.first.span.start },
    },
  ];
};

/** 言語パッケージが日付と読んだ範囲（April 1, 2024、SEP 01, 2022）。木を作るので、要るときだけ呼ぶ。 */
export const dateSpans = (doc: ProseDocument): Span[] =>
  doc.structure === undefined ? [] : inDocumentOrder(doc.structure).flatMap((node) => (node.kind === "date" ? [node.span] : []));

/** 更新日の刻印（「最終更新日:」「2025年6月20日」）は前置きに数えない。木を作るのは、数えて上限を超えたときだけ。 */
const withoutDateStamps = (doc: ProseDocument, paragraphs: readonly Paragraph[]): Paragraph[] => {
  const labels = (doc.lexicons["date-stamp-label"] ?? []).map((entry) => entry.pattern);
  const candidates = stampCandidates(
    doc.source,
    paragraphs.map((paragraph) => paragraph.span),
    dateSpans(doc),
  );
  const stamps = dateStampIndexes(candidates, labels);
  return paragraphs.filter((_, index) => !stamps.has(index));
};

/**
 * 本題に入るまでが長い。業務文書では、読み手は結論を探しに来ている。
 * 「本題」は最初の中見出し。中見出しが無い文書では、rule が requires の headings で動かず、動かなかった理由が出る。
 * 見出しが末尾の問い合わせ先や参考文献だけの文書（手紙の形の諮問）も、本題の見出しが無いので測らない。
 * 見出しが上の説明の例（Examples、記載例。語彙表 preamble-example-heading）だけの文書も同じで、見出しの前が本文。
 * 最初の段落が報道の日付行（AUSTIN, Texas — November 24, 2026 —）で始まる文書は、リードで全体を語る報道発表なので測らない。
 */
export const preambleLength: Detector = (doc, options): Finding[] => {
  const body = bodySectionOf(doc.sections);
  if (body === undefined) return [];
  const matter = [...(doc.lexicons["unnumbered-heading"] ?? []), ...(doc.lexicons["preamble-example-heading"] ?? [])].map((entry) =>
    entry.pattern.toLowerCase(),
  );
  if (hasOnlyMatterHeadings(doc.sections, body, matter)) return [];
  const noteMarks = (doc.lexicons["note-mark"] ?? []).map((entry) => entry.pattern);
  const all = preambleParagraphs(doc.paragraphs, body.span.start, doc.source, noteMarks);
  if (all.length <= options.limit) return [];
  const before = withoutDateStamps(doc, all);
  if (before.length <= options.limit) return [];
  const lead = all[0];
  if (lead !== undefined && opensWithDateline(doc.source, lead.span, dateSpans(doc))) return [];
  const first = before[0];
  return first === undefined
    ? []
    : [
        {
          rule: "preamble-length",
          severity: "info",
          line: 0,
          column: 0,
          quote: doc.source.slice(first.span.start, first.span.start + 80).trim(),
          values: { count: before.length, limit: options.limit, offset: first.span.start },
        },
      ];
};

export const wordsOf = (doc: ProseDocument): number => doc.sentences.reduce((sum, sentence) => sum + lengthOf(sentence, doc.lengthUnit), 0);
