import type { Detector, DetectorOptions, Finding, Lexicon, Paragraph, ProseDocument, Sentence } from "../plugin.ts";
import { entryCloses, entryOpens } from "./lexicon-match.ts";

// 節を所感の文（〜と思います、〜と感じています、I think ...）で閉じる節が、節のうちどれだけあるか。語はどれも語彙表が持ち、
// ここは組み方だけを知る。語彙表の group:
//   end    文の終わりの語（と思います、かもしれない）
//   open   文頭の語（I think、I feel）

const END = "end";
const OPEN = "open";
const DEFAULT_MIN_SECTIONS = 4;
const PERCENT = 100;

/** 文が所感の文なら、当たった語。 */
export const reflectionIn = (sentence: Sentence, lexicon: Lexicon): string | undefined =>
  lexicon.find((entry) => (entry.group === OPEN ? entryOpens(sentence, entry) : entry.group === END && entryCloses(sentence, entry)))?.pattern;

/** 節を閉じる文：節の中の最後の段落の、最後の文。段落の無い節（見出しと箇条書きだけ）は数えない。 */
export const sectionClosers = (doc: Pick<ProseDocument, "sections" | "paragraphs">): Sentence[] =>
  doc.sections.flatMap((section) => {
    const last = doc.paragraphs.filter((paragraph: Paragraph) => paragraph.span.start >= section.span.start && paragraph.span.start < section.span.end).at(-1);
    const closer = last?.sentences.at(-1);
    return closer === undefined ? [] : [closer];
  });

const minimumSections = (options: DetectorOptions): number => {
  const value = options.settings?.["min_sections"];
  return typeof value === "number" ? value : DEFAULT_MIN_SECTIONS;
};

/** 所感で閉じる節の割合（%）が limit 以上なら、その文ごとに一つ。節が min_sections より少ない文書は測らない。 */
export const sectionReflectionEnding: Detector = (doc, options): Finding[] => {
  const lexicon = options.lexicon ?? [];
  const closers = sectionClosers(doc);
  if (closers.length < minimumSections(options)) return [];
  const hits = closers.flatMap((sentence) => {
    const matched = reflectionIn(sentence, lexicon);
    return matched === undefined ? [] : [{ sentence, matched }];
  });
  const share = Math.round((hits.length * PERCENT) / closers.length);
  if (hits.length === 0 || share < options.limit) return [];
  return hits.map((hit) => ({
    rule: "",
    severity: "info",
    line: 0,
    column: 0,
    quote: hit.sentence.text.trim(),
    values: { matched: hit.matched, count: hits.length, sections: closers.length, share, limit: options.limit, offset: hit.sentence.span.start },
  }));
};
