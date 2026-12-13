// derived-figure-mismatch: the reading half. Reads each sentence, the lexicon derived-figure-word and the lexicons
// change-base, change-target, change-direction, number-word, amount-multiplier, percent-unit, approximate-marker and
// calendar-year-unit, and leaves the deciding to structure/derived-difference.ts and structure/derived-multiple.ts.
import type { Detector, Finding, ProseDocument } from "../plugin.ts";
import type { FigureVocabulary, Marked, Signed, Weighted } from "../structure/derived-figure.ts";
import { differenceSlips } from "../structure/derived-difference.ts";
import { multipleSlips } from "../structure/derived-multiple.ts";
import { numbersIn, type Approximate } from "../structure/part-share.ts";
import { quoteAround } from "./quote-around.ts";

const RULE = "derived-figure-mismatch";
const WORDS = "derived-figure-word";
const SIGNS: Readonly<Record<string, 1 | -1>> = { rise: 1, fall: -1 };

const patternsOf = (doc: ProseDocument, id: string, group?: string): string[] =>
  (doc.lexicons[id] ?? []).filter((entry) => group === undefined || entry.group === group).map((entry) => entry.pattern);

const positionedOf = (doc: ProseDocument, id: string): (Marked & Approximate)[] =>
  (doc.lexicons[id] ?? []).flatMap((entry) => (entry.position === undefined ? [] : [{ pattern: entry.pattern, position: entry.position }]));

const signedOf = (doc: ProseDocument): Signed[] =>
  (doc.lexicons["change-direction"] ?? []).flatMap((entry) => {
    const sign = SIGNS[entry.group ?? ""];
    return sign === undefined ? [] : [{ pattern: entry.pattern, sign }];
  });

const weightedOf = (doc: ProseDocument, id: string, group: string): Weighted[] =>
  (doc.lexicons[id] ?? []).flatMap((entry) => (entry.group === group && entry.weight !== undefined ? [{ pattern: entry.pattern, weight: entry.weight }] : []));

export const figureVocabularyOf = (doc: ProseDocument): FigureVocabulary => ({
  bases: positionedOf(doc, "change-base"),
  targets: positionedOf(doc, "change-target"),
  directions: signedOf(doc),
  amountLinks: patternsOf(doc, WORDS, "amount-link"),
  articles: patternsOf(doc, WORDS, "article"),
  otherBases: patternsOf(doc, WORDS, "other-base"),
  times: patternsOf(doc, WORDS, "times"),
  timesWords: weightedOf(doc, WORDS, "times-word"),
  numberWords: weightedOf(doc, "number-word", "digit"),
  multipleOf: patternsOf(doc, WORDS, "multiple-of"),
  multipleLinks: patternsOf(doc, WORDS, "link"),
  fillers: patternsOf(doc, WORDS, "filler"),
  multipliers: patternsOf(doc, "amount-multiplier"),
  percents: patternsOf(doc, "percent-unit"),
  approximates: positionedOf(doc, "approximate-marker"),
  yearUnits: patternsOf(doc, "calendar-year-unit"),
});

export const derivedFigure: Detector = (doc): Finding[] => {
  const vocabulary = figureVocabularyOf(doc);
  if (vocabulary.times.length === 0) return [];
  return doc.sentences.flatMap((sentence) => {
    const text = doc.source.slice(sentence.span.start, sentence.span.end);
    const numbers = numbersIn(text);
    return [...differenceSlips(text, numbers, vocabulary), ...multipleSlips(text, numbers, vocabulary)].map((slip) => ({
      rule: RULE,
      severity: "warning",
      line: 0,
      column: 0,
      quote: quoteAround(doc.source, slip.offset + sentence.span.start, slip.end + sentence.span.start),
      values: { written: slip.written, first: slip.first, second: slip.second, computed: slip.computed, offset: slip.offset + sentence.span.start },
    }));
  });
};
