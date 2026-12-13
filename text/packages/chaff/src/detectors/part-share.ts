// part-share-mismatch: the reading half. Reads each sentence, the lexicons part-share-word, percent-unit,
// approximate-marker and calendar-year-unit, and leaves the deciding to structure/part-share.ts.
import type { Detector, Finding, ProseDocument } from "../plugin.ts";
import { partShareSlips, type Approximate, type ShareVocabulary, type WholeMark } from "../structure/part-share.ts";
import { quoteAround } from "./quote-around.ts";

const RULE = "part-share-mismatch";

const patternsOf = (doc: ProseDocument, id: string, group?: string): string[] =>
  (doc.lexicons[id] ?? []).filter((entry) => group === undefined || entry.group === group).map((entry) => entry.pattern);

const wholeMarksOf = (doc: ProseDocument): WholeMark[] =>
  (doc.lexicons["part-share-word"] ?? []).flatMap((entry) =>
    entry.group === "whole" && entry.position !== undefined ? [{ pattern: entry.pattern, side: entry.position }] : [],
  );

const approximatesOf = (doc: ProseDocument): Approximate[] =>
  (doc.lexicons["approximate-marker"] ?? []).flatMap((entry) => (entry.position === undefined ? [] : [{ pattern: entry.pattern, position: entry.position }]));

export const shareVocabularyOf = (doc: ProseDocument): ShareVocabulary => ({
  wholeMarks: wholeMarksOf(doc),
  fillers: patternsOf(doc, "part-share-word", "filler"),
  subsets: patternsOf(doc, "part-share-word", "subset"),
  leads: patternsOf(doc, "part-share-word", "lead"),
  tails: patternsOf(doc, "part-share-word", "tail"),
  shareLeads: patternsOf(doc, "part-share-word", "share-lead"),
  percents: patternsOf(doc, "percent-unit"),
  approximates: approximatesOf(doc),
  yearUnits: patternsOf(doc, "calendar-year-unit"),
});

const SHOWN = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

export const partShare: Detector = (doc): Finding[] => {
  const vocabulary = shareVocabularyOf(doc);
  if (vocabulary.wholeMarks.length === 0) return [];
  return doc.sentences
    .flatMap((sentence) => partShareSlips(doc.source.slice(sentence.span.start, sentence.span.end), sentence.span.start, vocabulary))
    .map((slip) => ({
      rule: RULE,
      severity: "warning",
      line: 0,
      column: 0,
      quote: quoteAround(doc.source, slip.offset, slip.end),
      values: { part: slip.part, whole: slip.whole, written: slip.written, computed: SHOWN.format(slip.computed), offset: slip.offset },
    }));
};
