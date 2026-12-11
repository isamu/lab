import type { Detector, DetectorOptions, Finding, ProseDocument, Sentence } from "../plugin.ts";
import { closingShareFindings } from "./closing-share.ts";

// 段落を評価の語だけで閉じる（〜が重要です、〜は欠かせません、is essential）段落が、段落のうちどれだけあるか。語は語彙表が持ち、
// 割合の測り方は closing-share.ts が持つ。語そのものは人の文書のほうが多く書くので、段落の終わりという位置と割合で数える。

const DEFAULT_MIN_PARAGRAPHS = 5;

/** 段落を閉じる文：段落ごとの最後の文。箇条書きは段落に入らない。 */
export const paragraphClosers = (doc: Pick<ProseDocument, "paragraphs">): Sentence[] =>
  doc.paragraphs.flatMap((paragraph) => {
    const closer = paragraph.sentences.at(-1);
    return closer === undefined ? [] : [closer];
  });

const minimumParagraphs = (options: DetectorOptions): number => {
  const value = options.settings?.["min_paragraphs"];
  return typeof value === "number" ? value : DEFAULT_MIN_PARAGRAPHS;
};

/** 評価の語で閉じる段落の割合（%）が limit 以上なら、その文ごとに一つ。段落が min_paragraphs より少ない文書は測らない。 */
export const paragraphVerdictEnding: Detector = (doc, options): Finding[] =>
  closingShareFindings(paragraphClosers(doc), options.lexicon ?? [], options.limit, minimumParagraphs(options), "paragraphs");
