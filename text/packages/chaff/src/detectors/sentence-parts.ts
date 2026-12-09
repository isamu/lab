// Text the sentence splitter hands over as one sentence although the writer did not write one: lines of labels and values
// (When: Friday / Where: …), a legend of definitions (Term = what it means), a grammar written in a plain-text specification (body = signed / unsigned), a table whose cells
// a converter ran together (…設立1945年７月日染興業…, 39,0439,677…), and a quotation the writer introduces with a colon.
// Each is measured part by part, or not at all. Pure: the text in, the parts out.

import { escapeRegExp } from "../orthography.ts";
import type { Span } from "../plugin.ts";

const LINE_BREAK = /\n/u;
/** A sentence's end on a line: a stop, then any closing quotes or brackets. */
const LINE_ENDS_SENTENCE = /[.?!。？！][\s"'”’)\]）」』]*$/u;
/** A label of a few words, a colon, then the value (When: Friday, 12:30 / 日時：10月1日). */
const LABEL_LINE = /^[^\s:：][^:：]{0,59}[:：]\s*\S/u;
const MIN_LINES = 2;

const linesOf = (text: string): string[] =>
  text
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line !== "");

/** Two or more lines, each a label and its value, none closed by a stop: each line is measured as one. */
export const labelLineParts = (text: string): readonly string[] | undefined => {
  const lines = linesOf(text);
  if (lines.length < MIN_LINES) return undefined;
  return lines.every((line) => LABEL_LINE.test(line) && !LINE_ENDS_SENTENCE.test(line)) ? lines : undefined;
};

/** A term of up to four words, then = between spaces, then what it means (Late Orders = orders that have waited …). */
const DEFINITION_LINE = /^[^\s=]+(?: [^\s=]+){0,3}\s+=\s+\S/u;

/** Two or more lines of a legend, each a term and its meaning, none but the last closed by a stop: each line is measured as one. */
export const definitionLineParts = (text: string): readonly string[] | undefined => {
  const lines = linesOf(text);
  if (lines.length < MIN_LINES || !lines.every((line) => DEFINITION_LINE.test(line))) return undefined;
  return lines.slice(0, -1).some((line) => LINE_ENDS_SENTENCE.test(line)) ? undefined : lines;
};

/** A grammar rule (UTF8-char = UTF8-1 / UTF8-2): a name with no space in it, then = between spaces. */
const GRAMMAR_RULE = /^\p{L}[\p{L}\p{N}_-]*\s+=\s/u;
/** A grammar's comment line (; order of fields is not important). */
const GRAMMAR_COMMENT = /^;/u;

/** Most of its lines are grammar rules or a grammar's comments, at least one a rule: code, not a sentence. */
export const isGrammarBlock = (text: string): boolean => {
  const lines = linesOf(text);
  const rules = lines.filter((line) => GRAMMAR_RULE.test(line)).length;
  const comments = lines.filter((line) => GRAMMAR_COMMENT.test(line)).length;
  return rules > 0 && (rules + comments) * 2 > lines.length;
};

/**
 * Cells of numbers run together: a comma group past three digits (39,0439,677), or decimals one after another
 * (62.722.99.713.4). Four stops at least, so that a section number (3.5.3) or an address (192.168.1.1) is not one.
 */
const GLUED_NUMBER = /\d[,，]\d{4}|\d(?:[.．]\d+){4}/u;
/** A run of numbers, signs and empty-cell dashes (39,0439,6773,503…△0.6); it is cut out when it holds glued cells. */
const NUMBER_RUN = /[\d,，.．△▲－−%％-]+/gu;
const CUT = "\n";
/** The year of a date that opens a row: four digits, or an era name and its year (昭和59年, 令和元年). */
const rowYear = (eras: readonly string[]): string =>
  eras.length === 0 ? "[0-9０-９]{4}" : `(?:[0-9０-９]{4}|(?:${eras.map(escapeRegExp).join("|")})(?:[0-9０-９]{1,2}|元))`;
/** A date that opens a row, run into the cell before it and the cell after it (…設立1945年７月日染興業…, …を開始昭和59年４月東京…). */
const gluedDate = (eras: readonly string[]): RegExp =>
  new RegExp(
    `(?<=[\\p{Script=Han}\\p{Script=Katakana}\\p{Script=Hiragana}ー])(?=${rowYear(eras)}年[0-9０-９]{1,2}月[\\p{Script=Han}\\p{Script=Katakana}\\p{L}])`,
    "gu",
  );
/** Fewer glued dates than this are a sentence that names a date or two, not the rows of a chronology. */
const MIN_GLUED_DATES = 3;
/** A space between Japanese words inside a flattened table: where the converter kept a cell apart (…に開設 （注）１．…). */
const CELL_SPACE = /(?<=[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}ー）」])\s+(?=[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}（「])/u;

const nonEmpty = (parts: readonly string[]): string[] => parts.map((part) => part.trim()).filter((part) => part !== "");

/** Whether the text holds cells of numbers a converter ran together (39,0439,677). */
export const hasGluedNumbers = (text: string): boolean => GLUED_NUMBER.test(text);

/** Where the text holds numbers of several cells run together (8,45795.7 for 8,457 and 95.7): no digit in them can be read as one number. */
export const gluedNumberSpans = (text: string): Span[] =>
  [...text.matchAll(NUMBER_RUN)].filter((run) => GLUED_NUMBER.test(run[0])).map((run) => ({ start: run.index, end: run.index + run[0].length }));

/**
 * The cells of a table a converter flattened into one sentence, cut at the glued numbers or at each row's date. eras are
 * the era names a row's year may be written with (the calendar-era lexicon).
 */
export const flattenedTableParts = (text: string, eras: readonly string[] = []): readonly string[] | undefined => {
  if (hasGluedNumbers(text)) return nonEmpty(text.replace(NUMBER_RUN, (run) => (GLUED_NUMBER.test(run) ? CUT : run)).split(CUT));
  const rows = text.split(gluedDate(eras));
  return rows.length > MIN_GLUED_DATES ? nonEmpty(rows.flatMap((row) => row.split(CELL_SPACE))) : undefined;
};

/**
 * A figure cell with a second figure in brackets after it (201（16）, 2,262（79）, 117（－）): a table's count and the count
 * it holds apart (temporary staff, the year before). Full-width brackets only, so a volume and issue (66(3)) is not one.
 */
const FIGURE_CELL = /(?<![\d,，])\d[\d,，]*（ ?(?:\d[\d,，]*|[－―−]) ?）/gu;
/** Fewer such cells than this are a sentence that gives a figure or two with another in brackets, not the rows of a table. */
const MIN_FIGURE_CELLS = 3;

/** The cells of a flattened table whose rows each end in a figure and a bracketed figure, cut at those figures. */
export const figureCellParts = (text: string): readonly string[] | undefined =>
  (text.match(FIGURE_CELL)?.length ?? 0) >= MIN_FIGURE_CELLS ? nonEmpty(text.split(FIGURE_CELL)) : undefined;

/**
 * A header cell closed by its unit in brackets and glued to the next cell (資本金（千円）主要な…, 割合（％）関係内容): a
 * table's header row. A sentence names a unit before a particle or a comma (金額（千円）は), not before the next heading.
 */
const GLUED_UNIT_HEADER = /[（(](?:％|%|人|名|株|件|台|社|円|千円|百万円)[）)](?=[\p{Script=Han}\p{Script=Katakana}（(])/gu;
/** Fewer glued header cells than this are a unit named once, not a header row. */
const MIN_GLUED_UNIT_HEADERS = 2;

/** The cells of a flattened table with a header row of units, cut at each unit and at the spaces between cells. */
export const unitHeaderParts = (text: string): readonly string[] | undefined =>
  (text.match(GLUED_UNIT_HEADER)?.length ?? 0) >= MIN_GLUED_UNIT_HEADERS
    ? nonEmpty(text.split(GLUED_UNIT_HEADER).flatMap((part) => part.split(CELL_SPACE)))
    : undefined;

/** A quotation the writer opens after a colon (has observed: "The credibility of money …"), in straight or curly quotes. */
const COLON_QUOTATION = /[:：]\s*["“]([^"“”]+)["”]/gu;

/** The quoted words after a colon and the writer's own words around them, measured apart: the quotation is not the writer's to shorten. */
export const colonQuotationParts = (text: string): readonly string[] | undefined => {
  const quotes = [...text.matchAll(COLON_QUOTATION)].map((match) => match[1] ?? "");
  if (quotes.length === 0) return undefined;
  return nonEmpty([text.replace(COLON_QUOTATION, ":"), ...quotes]);
};

/** One listed word, quoted or not, with no space in it (typhoon, “taifun”, ty[f]oon). */
const LISTED_WORD = /^["“‘']?\p{L}[\p{L}\p{M}[\]'’-]*["”’']?$/u;
/** Fewer listed words than this are a short list a sentence names (red, blue, and green), not a catalogue of forms. */
const MIN_LISTED_WORDS = 5;
/** "and" or "or" between the last two listed words, after a comma or alone (…, tyfoon and typhoon). */
const LAST_JOIN = /\s(?:and|or)\s/u;
const LEADING_JOIN = /^(?:and|or)\s+/u;
/** What may close the list: a stop or an ellipsis. */
const LIST_CLOSE = /[.…]$/u;

const listedItems = (list: string): string[] =>
  list
    .replace(LIST_CLOSE, "")
    .split(",")
    .flatMap((item) => item.trim().replace(LEADING_JOIN, "").split(LAST_JOIN))
    .map((item) => item.trim());

/** The words before the last colon and each word of a catalogue after it (the spellings of a name), measured apart: the list holds no clause. */
export const colonWordListParts = (text: string): readonly string[] | undefined => {
  const colon = Math.max(text.lastIndexOf(":"), text.lastIndexOf("："));
  if (colon < 0) return undefined;
  const items = listedItems(text.slice(colon + 1).trim());
  if (items.length < MIN_LISTED_WORDS || !items.every((item) => LISTED_WORD.test(item))) return undefined;
  return nonEmpty([text.slice(0, colon), ...items]);
};

/**
 * A sentence that opens the text inside parentheses and closes there ("(Don't bother … now.)"), then the next sentence: a
 * splitter that does not cut after ".)" runs them together. Only at the start, where the splitter already cut before "(".
 */
const PARENTHETICAL_SENTENCE_HEAD = /^\([^()]*[.?!]\)(?=\s+["“]?\p{Lu})/u;

/** A parenthesised sentence and the sentence after it, measured apart. */
export const parentheticalSentenceParts = (text: string): readonly string[] | undefined => {
  const head = PARENTHETICAL_SENTENCE_HEAD.exec(text)?.[0];
  return head === undefined ? undefined : nonEmpty([head, text.slice(head.length)]);
};

/** A header cell closed by its unit in brackets (所有割合(％), 従業員数（人）, 資本金(百万円)). */
const UNIT_HEADER = /[（(](?:％|%|人|名|株|件|台|社|円|千円|百万円)[）)]/gu;
/** Fewer unit headers than this are a sentence that names a unit or two, not a table's header row. */
const MIN_UNIT_HEADERS = 3;

/** Ditto marks in a row (―〃〃〃): cells that repeat the row above, which only a table has. */
const DITTO_CELLS = /〃\s*〃/u;

/**
 * Whether a sentence is a table a converter flattened: glued numbers, rows opened by dates, a header row of cells closed by
 * units, or ditto cells.
 */
export const isFlattenedTable = (text: string, eras: readonly string[] = []): boolean =>
  flattenedTableParts(text, eras) !== undefined || (text.match(UNIT_HEADER)?.length ?? 0) >= MIN_UNIT_HEADERS || DITTO_CELLS.test(text);

/** A decimal cell run in between a bracketed cell and the next cell's word (（日本）100.0自動車関連): where one row's cells meet. */
const GLUED_DECIMAL_CELL = /[)）]\d{1,3}\.\d+(?=\p{L})/gu;
/** Fewer such joins than this are a version or a figure after a name (（RSL）1.0), not the rows of a table. */
const MIN_GLUED_ROWS = 3;

/**
 * Whether a block of text (a paragraph) is a table a converter flattened: a flattened table by the sentence signals, or a
 * decimal cell glued between a bracketed cell and the next cell in row after row. Its sentences are rows cut at the
 * stops inside cells, not the writer's sentences.
 */
export const isFlattenedTableBlock = (text: string): boolean => isFlattenedTable(text) || (text.match(GLUED_DECIMAL_CELL)?.length ?? 0) >= MIN_GLUED_ROWS;
