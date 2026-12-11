import type { Detector, DetectorOptions, Finding, Paragraph, ProseDocument, Sentence } from "../plugin.ts";
import { closingShareFindings } from "./closing-share.ts";

// 節を所感の文（〜と思います、〜と感じています、I think ...）で閉じる節が、節のうちどれだけあるか。語はどれも語彙表が持ち
// （end：と思います、open：I think）、割合の測り方は closing-share.ts が持つ。

const DEFAULT_MIN_SECTIONS = 4;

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
export const sectionReflectionEnding: Detector = (doc, options): Finding[] =>
  closingShareFindings(sectionClosers(doc), options.lexicon ?? [], options.limit, minimumSections(options), "sections");
