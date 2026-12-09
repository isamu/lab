import { noteLabelLength } from "../labelled-note-paragraphs.ts";
import { lengthOf, proseText } from "../measure.ts";
import type { Detector, DetectorOptions, Finding, LengthUnit, ProseDocument, Sentence, Span } from "../plugin.ts";
import { inDocumentOrder } from "../structure/issues.ts";
import { lazyCells } from "../table-cells.ts";
import { authorListSaving, citationLead, withoutEarlierReference } from "./citation-sentence.ts";
import { isCitationString, wordsAroundCitation } from "./citation-string.ts";
import { documentSubjects } from "./email-letter.ts";
import { isNameList } from "./name-list-sentence.ts";
import { pageMarkerPattern, pageMarkerSize } from "./page-marker.ts";
import { quotedSentenceParts } from "./quoted-sentences.ts";
import { isReproduced, reproducedSpans } from "./reproduced-text.ts";
import { runInTitleParts } from "./run-in-title.ts";
import {
  colonQuotationParts,
  colonWordListParts,
  figureCellParts,
  flattenedTableParts,
  definitionLineParts,
  isGrammarBlock,
  labelLineParts,
  parentheticalSentenceParts,
  unitHeaderParts,
} from "./sentence-parts.ts";
import { isInListItem, isReferenceLine, isTitleLine, quotedTitleWords, remarkAfterTitle, termSeriesSaving } from "./sentence-title.ts";
import { titleSeriesSaving } from "./title-series.ts";

type Measure = { readonly size: number; readonly limit: number; readonly variant?: string };

/** A reference the document's tree found (第13条), where it is written and its words. */
type Citation = Span & { readonly label: string };

/** The source, the page markers' pattern, the citation signals ("see"), the era names, the spans of the list items and the references, read once per document. */
type SentenceWords = {
  readonly source: string;
  readonly citations: () => readonly Citation[];
  readonly markers: RegExp | undefined;
  readonly citationSignals: readonly string[];
  readonly eras: readonly string[];
  readonly listItems: readonly { readonly start: number; readonly end: number }[];
  /** The words and marks that label a note (注, ※). */
  readonly noteLabels: { readonly words: readonly string[]; readonly marks: readonly string[] };
};

/** 注の頭の札と番号（（注）１．、※3:）は注の言葉ではないので数えない。文字で数えるときだけ。 */
const noteLabelSize = (text: string, unit: LengthUnit, words: SentenceWords): number =>
  unit === "char" ? noteLabelLength(text, words.noteLabels.words, words.noteLabels.marks) : 0;

/**
 * Words of a title and of a listed run of quoted terms, which the writer did not build into a sentence: a line with no
 * full stop that is a title is not measured, a quoted title in a list item (- CA 23-1 “Changes to …” (January 31, 2023))
 * is not counted, and quoted terms listed one after another ("MUST", "MUST NOT", … and "OPTIONAL") count as one word.
 * Only where words are the unit: the shapes are read from capitals and spaces.
 */
const unwrittenWords = (sentence: Sentence, text: string, listItems: SentenceWords["listItems"]): number =>
  termSeriesSaving(text) +
  authorListSaving(text) +
  titleSeriesSaving(text) +
  (isInListItem(sentence.span, listItems) || isReferenceLine(text) ? quotedTitleWords(text) : 0);

/**
 * A comma or a stop typed with one space before it ("the same brick , and"). It is no word of its own. One space only:
 * the spaces that hide markup ("**TITLE**.", "[link](url),") are left counted, as the measure has always read them.
 */
const TYPED_LOOSE_STOP = /(?<=[\p{L}\p{N}]) [,.;:!?]+(?=\s|$)/gu;

/** A sentence's length; where words are the unit, a typed loose comma or stop is not counted. */
const sentenceSize = (sentence: Sentence, unit: LengthUnit): number =>
  lengthOf(sentence, unit) - (unit === "word" ? [...sentence.text.matchAll(TYPED_LOOSE_STOP)].length : 0);

const sizeOf = (text: string, unit: LengthUnit): number =>
  unit === "word" ? text.split(/\s+/u).filter((word) => word.length > 0).length : text.replace(/\s+/gu, "").length;

/**
 * 「」の中に句点で閉じた文が二つ以上あれば、その一つ一つと括弧の外を別に測る（引いた事故の報告「…転落。…入院。」）。
 * 前か直後の括弧に条を挙げて引いた一文（第13条「…ものとする。」）も同じ。citations はその文に書いた参照の言葉。
 */
const longestQuotedPart = (text: string, size: number, markers: RegExp | undefined, citations: readonly string[]): number => {
  const parts = quotedSentenceParts(text, citations);
  return parts.length === 1 ? size : Math.max(...parts.map((part) => sizeOf(part, "char") - pageMarkerSize(part, markers, "char")));
};

/**
 * 文書と違う言語の文（和文の中の英文）は、その言語の単位と上限で測る。rule がその言語の段を持たなければ文書のもので。
 * 印刷版のページの印（( printed page 52044)）は文の言葉ではないので数えない。
 * 脚注の文献の記載（著者 (2025), "題," …）も書き手の文ではないので、その前に書き手が置いた言葉（For example, see …）だけを測る。
 */
const measureOf = (sentence: Sentence, unit: LengthUnit, options: DetectorOptions, words: SentenceWords): Measure => {
  const lead = citationLead(proseText(sentence), words.citationSignals);
  if (lead !== undefined) return { size: sizeOf(withoutEarlierReference(lead), unit), limit: options.limit };
  const embedded = sentence.embeddedLanguage;
  const limit = embedded === undefined ? undefined : options.embeddedLimits?.[embedded.id];
  if (embedded === undefined || limit === undefined) return { size: ownSize(sentence, unit, words), limit: options.limit };
  return { size: sentenceSize(sentence, embedded.lengthUnit), limit, variant: `embedded-${embedded.id}` };
};

/** Code or a citation string: nothing in it is the writer's sentence. A title line too, where words are the unit. */
const isUnwritten = (sentence: Sentence, text: string, unit: LengthUnit, words: SentenceWords): boolean =>
  isGrammarBlock(sentence.text) || isCitationString(text, words.citationSignals) || (unit === "word" && isTitleLine(text));

const startsLine = (sentence: Sentence, source: string): boolean => sentence.span.start === 0 || source[sentence.span.start - 1] === "\n";

/** A link title run into its blurb, where characters are the unit and the sentence opens a line. */
const titleParts = (sentence: Sentence, text: string, unit: LengthUnit, source: string): readonly string[] | undefined =>
  unit === "char" && startsLine(sentence, source) ? runInTitleParts(text) : undefined;

/** The parts measured one by one when the splitter ran several things into one sentence (label lines, a legend, table cells, a quotation, a title). */
const partsOf = (sentence: Sentence, text: string, unit: LengthUnit, words: SentenceWords): readonly string[] | undefined =>
  labelLineParts(sentence.text) ??
  definitionLineParts(sentence.text) ??
  flattenedTableParts(text, words.eras) ??
  figureCellParts(text) ??
  unitHeaderParts(text) ??
  colonWordListParts(text) ??
  colonQuotationParts(text) ??
  parentheticalSentenceParts(text) ??
  titleParts(sentence, text, unit, words.source);

/** The length of a sentence in the document's language, without what the writer did not write as one. */
const ownSize = (sentence: Sentence, unit: LengthUnit, words: SentenceWords): number => {
  const text = proseText(sentence);
  if (isUnwritten(sentence, text, unit, words)) return 0;
  const aroundCitation = unit === "word" ? wordsAroundCitation(text, words.citationSignals) : undefined;
  if (aroundCitation !== undefined) return sizeOf(aroundCitation, unit);
  const parts = partsOf(sentence, text, unit, words);
  if (parts !== undefined)
    return Math.max(0, ...parts.map((part) => sizeOf(part, unit) - pageMarkerSize(part, words.markers, unit) - noteLabelSize(part, unit, words)));
  const remark = unit === "word" ? remarkAfterTitle(text) : undefined;
  if (remark !== undefined) return sizeOf(remark, unit);
  const unwritten = unit === "word" ? unwrittenWords(sentence, text, words.listItems) : 0;
  const size = sentenceSize(sentence, unit) - pageMarkerSize(text, words.markers, unit) - noteLabelSize(text, unit, words) - unwritten;
  return unit === "char" ? longestQuotedPart(text, size, words.markers, quotedCitations(sentence, text, words)) : size;
};

/** 句点で閉じた引用（。」）のある文だけが木を読む。構造の rule が全部切ってあっても、木を組む手間をほかの文に払わせない。 */
const QUOTED_CLOSE = "。」";
const quotedCitations = (sentence: Sentence, text: string, words: SentenceWords): string[] =>
  text.includes(QUOTED_CLOSE) ? citationsIn(sentence.span, words.citations()) : [];

/** The words of the references written inside a span. */
const citationsIn = (span: Span, citations: readonly Citation[]): string[] =>
  citations.filter((citation) => span.start <= citation.start && citation.end <= span.end).map((citation) => citation.label);

/** The references in the document's tree, each with the words it is written in. */
const citationsOf = (doc: ProseDocument): Citation[] =>
  doc.structure === undefined
    ? []
    : inDocumentOrder(doc.structure)
        .filter((node) => node.kind === "reference")
        .map((node) => ({ start: node.span.start, end: node.span.end, label: doc.source.slice(node.span.start, node.span.end).trim() }));

/**
 * The texts of the document's subject fields: each subject line (Subject: …) and each value (the line under a bare SUBJECT:).
 * A subject is no sentence; email-subject-length measures it.
 */
const subjectTexts = (doc: ProseDocument): ReadonlySet<string> =>
  new Set(
    documentSubjects(doc)
      .flatMap((line) => [line.subject, doc.source.slice(line.start).split("\n", 1)[0] ?? ""])
      .map((text) => text.trim())
      .filter((text) => text !== ""),
  );

export const sentenceLength: Detector = (doc, options): Finding[] => {
  const words: SentenceWords = {
    source: doc.source,
    citations: lazyCells(() => citationsOf(doc)),
    markers: pageMarkerPattern((options.lexicon ?? []).map((entry) => entry.pattern)),
    citationSignals: (doc.lexicons["citation-signal"] ?? []).map((entry) => entry.pattern),
    eras: (doc.lexicons["calendar-era"] ?? []).map((entry) => entry.pattern),
    listItems: doc.lists.flatMap((list) => list.itemSpans),
    noteLabels: {
      words: (doc.lexicons["note-paragraph-label"] ?? []).map((entry) => entry.pattern),
      marks: (doc.lexicons["note-mark"] ?? []).map((entry) => entry.pattern),
    },
  };
  const long = doc.sentences
    .map((sentence) => ({ sentence, measure: measureOf(sentence, doc.lengthUnit, options, words) }))
    .filter(({ sentence, measure }) => measure.size > measure.limit && !isNameList(proseText(sentence)));
  const subjects = long.length === 0 ? new Set<string>() : subjectTexts(doc);
  // 他の文書から引き写した文（法律の条、「reads as follows:」の後の段落）は書き手の文ではない。探すのに文書の木を組むので、長い文があるときだけ。
  const reproduced =
    long.length === 0
      ? []
      : reproducedSpans(
          doc.structure,
          doc.paragraphs,
          doc.source,
          (doc.lexicons["verbatim-lead"] ?? []).map((entry) => entry.pattern),
        );
  return long
    .filter(({ sentence }) => !isReproduced(sentence.span, reproduced) && !subjects.has(proseText(sentence).trim()))
    .map(({ sentence, measure }) => ({
      rule: "max-sentence-length",
      severity: "warning",
      line: 0,
      column: 0,
      quote: proseText(sentence),
      values: { count: measure.size, limit: measure.limit, offset: sentence.span.start },
      ...(measure.variant === undefined ? {} : { variant: measure.variant }),
    }));
};
