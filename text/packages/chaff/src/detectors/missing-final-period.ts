import { isLinkLabel } from "./link-label.ts";
import type { Detector, Finding, LexiconEntry, Paragraph, ProseDocument, Span, Token } from "../plugin.ts";
import { formMinority } from "./form-minority.ts";
import { captionParagraphs, slotParagraphs } from "./final-period-captions.ts";
import { isHeaderField } from "./email-letter.ts";

// A paragraph whose last sentence stops without its closing mark, in a document whose other paragraphs end with one. It
// takes no side: a document that ends none of its paragraphs with the mark (slides, labels) is not reported. The marks
// come from the language's lexicon "final-period": group "end" is the period, group "other-end" closes a sentence another
// way (？, ！) so the paragraph is not counted, group "note" opens a note line, and group "label" opens a run-in heading. The
// lexicon is read directly rather than as the rule's word list, since its marks are what a fixed paragraph ends with.

/** A paragraph's end, and whether it closes with a sentence-ending mark. form is "closed" or "open". */
export type ParagraphEnd = { readonly offset: number; readonly form: string; readonly text: string };

/** The marks the detector reads, from the lexicon. */
export type PeriodMarks = {
  readonly ends: readonly string[];
  readonly otherEnds: readonly string[];
  readonly notes: readonly string[];
  readonly labels: readonly string[];
};

/** Brackets and quotes that may follow a closing mark (〜です。」). */
const CLOSERS = '」』）)"”’';
/** A line that is itself a quotation closes like a sentence. */
const QUOTE_CLOSERS = "」』";
/** A paragraph ending in a colon leads into a list or a block; it is not a sentence left open. */
const LEAD_IN = /[：:]$/u;
/** A paragraph opened by a colon, under a term, is the description in a definition list (a term, then ": what it does"). */
const DESCRIPTION = /^[：:](?![：:])/u;
/** Two spaces in a row, half- or full-width, lay a line out like a table (an ingredient, then its amount), so it is not a sentence. */
const LAYOUT = /[ \u3000]{2}/u;
/** Fewer characters than this is a label or a caption, not a sentence. */
const MIN_SENTENCE_CHARS = 15;
/** A cell is short: a one-line paragraph this long or longer is a clause (…と認められた場合), not a cell before the term. A paragraph masked to nothing (a quotation) is no cell either. */
const MAX_CELL_CHARS = MIN_SENTENCE_CHARS * 2;
/** Words that end a clause: a verb, an adjective or an auxiliary in its dictionary form ends the sentence. */
const PREDICATE: ReadonlySet<string> = new Set(["VERB", "ADJ", "AUX"]);

/** The line's last mark before any closing brackets and quotes is one of these. */
const endsWithMark = (line: string, marks: readonly string[]): boolean => {
  const chars = Array.from(line);
  return marks.includes(chars[chars.findLastIndex((char) => !CLOSERS.includes(char))] ?? "");
};

const isClosed = (line: string, ends: readonly string[]): boolean => endsWithMark(line, ends) || QUOTE_CLOSERS.includes(line.at(-1) ?? "\0");

/** A note, a laid-out row, or a question or exclamation: not a sentence that could take the period. */
const isAside = (line: string, marks: PeriodMarks): boolean =>
  marks.notes.some((note) => line.startsWith(note)) || LAYOUT.test(line) || endsWithMark(line, marks.otherEnds);

const opensWithLabel = (body: string, marks: PeriodMarks): boolean => marks.labels.some((label) => body.trimStart().startsWith(label));

/**
 * A paragraph of one line opened by a heading mark (●1人で作業しない), not closed, with a paragraph of prose after it: it
 * heads that text. A run of such lines one after another is a list of sentences, and is counted.
 */
const isRunInHeading = (body: string, after: string | undefined, marks: PeriodMarks): boolean =>
  !body.includes("\n") &&
  opensWithLabel(body, marks) &&
  !isClosed(body.trim(), marks.ends) &&
  after !== undefined &&
  after.trim() !== "" &&
  !opensWithLabel(after, marks);

/** The paragraph's last word ends a sentence: a predicate written in its dictionary form (〜します, 〜である, 望ましい). */
const endsInPredicate = (paragraph: Paragraph): boolean => {
  const last = (paragraph.sentences.at(-1)?.tokens ?? []).filter((token: Token) => token.surface.trim() !== "").at(-1);
  return last !== undefined && PREDICATE.has(last.pos) && last.lemma === last.surface;
};

const bodyOf = (text: string, paragraph: Paragraph): string => text.slice(paragraph.span.start, paragraph.span.end).trim();

/** A term of a definition list: one short line with no closing mark, or a description of the same term before it. */
const isTerm = (body: string, marks: PeriodMarks): boolean =>
  DESCRIPTION.test(body) || (!body.includes("\n") && Array.from(body).length < MIN_SENTENCE_CHARS && !isClosed(body, marks.ends));

/**
 * A description in a definition list, written like a table cell rather than a sentence: a paragraph opened by a colon
 * right under a term (プレビュー / :入力した内容をプレビューできます).
 */
const isDescription = (text: string, paragraph: Paragraph, marks: PeriodMarks, previous: Paragraph | undefined): boolean =>
  DESCRIPTION.test(bodyOf(text, paragraph)) && previous !== undefined && isTerm(bodyOf(text, previous), marks);

/**
 * A cell of a table laid out as paragraphs: a term line with its note under it (乾式バッテリー / …マンガンバッテリーも含む), right after
 * another open one-line cell (ニッケル水素電池等). The note annotates the term, like the cell it came from.
 */
const isTermCell = (text: string, paragraph: Paragraph, marks: PeriodMarks, previous: Paragraph | undefined): boolean => {
  const [first, ...rest] = bodyOf(text, paragraph).split("\n");
  const cellBefore = previous === undefined ? "\n" : bodyOf(text, previous);
  const isCell = cellBefore !== "" && !cellBefore.includes("\n") && Array.from(cellBefore).length < MAX_CELL_CHARS && !isClosed(cellBefore, marks.ends);
  return rest.length > 0 && isTerm(first?.trim() ?? "", marks) && isCell;
};

/** How a paragraph ends, or undefined when its last line is not a sentence (a label, a lead-in, a note, a laid-out row). */
export const paragraphEnd = (text: string, paragraph: Paragraph, marks: PeriodMarks, next?: Paragraph, previous?: Paragraph): ParagraphEnd | undefined => {
  if (isDescription(text, paragraph, marks, previous) || isTermCell(text, paragraph, marks, previous)) return undefined;
  const body = text.slice(paragraph.span.start, paragraph.span.end).trimEnd();
  const last = body.split("\n").at(-1)?.trim() ?? "";
  if (Array.from(last).length < MIN_SENTENCE_CHARS || LEAD_IN.test(last)) return undefined;
  const offset = paragraph.span.start + body.length - 1;
  const after = next === undefined ? undefined : text.slice(next.span.start, next.span.end);
  if (isAside(last, marks) || isRunInHeading(body, after, marks)) return undefined;
  if (isClosed(last, marks.ends)) return { offset, form: "closed", text: last };
  // A closing parenthetical after the sentence (〜します（別紙を参照する）) is not where the period goes.
  return !CLOSERS.includes(last.at(-1) ?? "\0") && endsInPredicate(paragraph) ? { offset, form: "open", text: last } : undefined;
};

const marksOf = (lexicon: readonly LexiconEntry[]): PeriodMarks => ({
  ends: lexicon.filter((entry) => entry.group === "end").map((entry) => entry.pattern),
  otherEnds: lexicon.filter((entry) => entry.group === "other-end").map((entry) => entry.pattern),
  notes: lexicon.filter((entry) => entry.group === "note").map((entry) => entry.pattern),
  labels: lexicon.filter((entry) => entry.group === "label").map((entry) => entry.pattern),
});

/** A paragraph of one line opened by a header field (件名：…, Subject: …): a label and its value, not a sentence. Read from the source line, since the paragraph may start past the label. */
const isFieldLine = (source: string, paragraph: Paragraph, fields: readonly string[]): boolean => {
  const line = source.slice(source.lastIndexOf("\n", paragraph.span.start - 1) + 1, paragraph.span.end).trim();
  return !line.includes("\n") && isHeaderField(line, fields);
};

/** A paragraph of one line that is the words of a link (Google Arts & Cultureで見る): it points somewhere, and is no sentence. */
const isLinkLine = (text: string, paragraph: Paragraph, endings: readonly string[]): boolean => {
  const body = bodyOf(text, paragraph);
  return !body.includes("\n") && isLinkLabel(body, endings);
};

/** A list item's marker (-, *, +, 1., 1)) with the spaces after it. */
const ITEM_MARKER = /^\s*(?:[-*+]|\d+[.)])\s+/u;

/** The last line of a list item's own text, before any list nested in it, without its marker. */
const itemEnd = (text: string, item: Span): string => {
  const [head = "", ...rest] = text.slice(item.start, item.end).split("\n");
  const nested = rest.findIndex((line) => ITEM_MARKER.test(line));
  const own = [head, ...(nested === -1 ? rest : rest.slice(0, nested))].filter((line) => line.trim() !== "");
  return (own.at(-1) ?? "").replace(ITEM_MARKER, "").trim();
};

/**
 * List items written as sentences and closed with the mark (- 有効期限は発行日から三十日です。). A writer who closes even list items
 * closes sentences, so they count toward the closed paragraphs. An open item is no sign either way, since list items are often
 * left without the mark, and an item is never reported.
 */
const closedItems = (text: string, lists: ProseDocument["lists"], marks: PeriodMarks): ParagraphEnd[] =>
  lists.flatMap((list) =>
    list.itemSpans.flatMap((item) => {
      const last = itemEnd(text, item);
      const counted = Array.from(last).length >= MIN_SENTENCE_CHARS && !isAside(last, marks) && isClosed(last, marks.ends);
      return counted ? [{ offset: item.start, form: "closed", text: last }] : [];
    }),
  );

export const missingFinalPeriod: Detector = (doc: ProseDocument, options): Finding[] => {
  const text = doc.prose ?? doc.source;
  const marks = marksOf(doc.lexicons["final-period"] ?? []);
  const fields = (doc.lexicons["email-header-field"] ?? []).map((entry) => entry.pattern);
  const captions = captionParagraphs(
    text,
    doc.sections,
    slotParagraphs(text, doc.paragraphs, (line) => isClosed(line, marks.ends)),
  );
  const linkEndings = (doc.lexicons["link-label-ending"] ?? []).map((entry) => entry.pattern);
  const ends = doc.paragraphs.flatMap((paragraph, index) =>
    captions.has(index) || isFieldLine(doc.source, paragraph, fields) || isLinkLine(text, paragraph, linkEndings)
      ? []
      : (paragraphEnd(text, paragraph, marks, doc.paragraphs[index + 1], doc.paragraphs[index - 1]) ?? []),
  );
  const minority = formMinority([...ends, ...closedItems(text, doc.lists, marks)], options.limit);
  if (minority === undefined || minority.usual.form !== "closed") return [];
  return minority.odd.map((end) => ({
    rule: "",
    severity: "info",
    line: 0,
    column: 0,
    quote: end.text,
    values: { count: minority.odd.length, of: ends.length, offset: end.offset },
  }));
};
