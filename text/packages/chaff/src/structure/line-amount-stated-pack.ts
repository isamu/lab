import type { StructureIssue } from "./issues.ts";
import { linesOf, type Line } from "./lines.ts";
import { tablesOf } from "../facts/table-facts.ts";
import { roundedMatches } from "./tax.ts";
import { holds } from "./change-rate-table.ts";
import { cellNumber, cellsOf, headingBase, plain, shownExpected, type Cell, type CellNumber } from "./line-amount.ts";

/**
 * A price list that states its count per pack once outside the price table (1箱の入数：1,000枚, Count per box: 1,000
 * envelopes) and prices one piece and one pack in the table (1枚の単価, Price per envelope beside 1箱の価格, Box price):
 * count × the price of one piece is the pack price. The piece is the stated count's own unit (枚, envelope), so a price
 * per another unit is not read. A discount column beside them may already be in the price or still to be taken off it,
 * so either reading is right. Pure.
 */
export type StatedPackWords = {
  /** Labels of the count per pack (pack-count-column). */
  readonly packCount: readonly string[];
  /** Headings of the pack price (pack-price-column). */
  readonly packPrice: readonly string[];
  /** Headings of a unit price (unit-price-column), and of a price per one piece with {unit} for its unit (piece-price-column). */
  readonly unitPrice: readonly string[];
  readonly piecePrice: readonly string[];
  /** Words saying an amount includes tax (tax-included-word). */
  readonly taxIncluded: readonly string[];
};

const CENTS = 100;
const WHOLE = 100;
const UNIT = "{unit}";
const LABELLED = /^[ \t]*(?:[-*+][ \t]+)?([^:：|]{1,40})[:：][ \t]*(\S.*)$/u;
const PERCENT = /^(\d{1,2}(?:\.\d+)?)[ \t]?%$/u;
const DIGIT = /\d/u;
const PLURAL_ENDINGS = ["es", "s"];

/** The count per pack and the unit it counts, as written ("1,000枚": 1000, 枚). */
type StatedCount = { readonly value: number; readonly unit: string; readonly written: string };

const named = (text: string, names: readonly string[]): boolean => {
  const key = plain(text).toLowerCase();
  return names.some((name) => plain(name).toLowerCase() === key);
};

const countIn = (cell: Cell): StatedCount | undefined => {
  const number = cellNumber(cell);
  if (number === undefined || number.before !== "" || number.after === "" || DIGIT.test(number.after)) return undefined;
  return { value: number.value, unit: number.after.toLowerCase(), written: number.written };
};

/** A label and its value: a two-column table's row, or a "label: value" line. */
const labelledPairs = (lines: readonly Line[]): [Cell, Cell][] => {
  const rows = tablesOf(lines).flatMap(({ rows: body }) => body.map(cellsOf).filter((cells) => cells.length === 2));
  const pairs = lines.flatMap((line) => {
    const match = line.text.includes("|") ? null : LABELLED.exec(line.text);
    return match === null
      ? []
      : [
          [
            { start: line.start, text: match[1] ?? "" },
            { start: line.start + line.text.indexOf(match[2] ?? ""), text: match[2] ?? "" },
          ],
        ];
  });
  return [...rows, ...pairs].flatMap(([label, value]) => (label === undefined || value === undefined ? [] : [[label, value] satisfies [Cell, Cell]]));
};

/** The one count per pack the document states; undefined when it states none, or two that differ. */
const statedCountOf = (lines: readonly Line[], words: StatedPackWords): StatedCount | undefined => {
  const counts = labelledPairs(lines).flatMap(([label, value]) => {
    const count = named(label.text, words.packCount) ? countIn(value) : undefined;
    return count === undefined ? [] : [count];
  });
  const kinds = new Set(counts.map((count) => `${String(count.value)} ${count.unit}`));
  return kinds.size === 1 ? counts[0] : undefined;
};

/** The unit and its singular forms ("envelopes", "envelope"). */
const unitForms = (unit: string): string[] => [unit, ...PLURAL_ENDINGS.flatMap((ending) => (unit.endsWith(ending) ? [unit.slice(0, -ending.length)] : []))];

const isPiecePrice = (cell: Cell, unit: string, words: StatedPackWords): boolean => {
  if (named(cell.text, words.unitPrice)) return true;
  const base = headingBase(cell);
  return words.piecePrice.some((template) => unitForms(unit).some((form) => plain(template.replace(UNIT, form)).toLowerCase() === base));
};

type PackTable = { readonly piece: number; readonly pack: number; readonly ignored: readonly number[] };

/** The pack price restated with tax (1箱の価格（税込） beside 1箱の価格（税抜）): its numbers do not change the pack price. */
const restatedColumns = (header: readonly Cell[], pack: number, words: StatedPackWords): number[] => {
  const packCell = header[pack];
  return header.flatMap((cell, index) => {
    const restated = packCell !== undefined && index !== pack && words.taxIncluded.some((word) => holds(plain(cell.text).toLowerCase(), word));
    return restated && headingBase(cell) === headingBase(packCell) ? [index] : [];
  });
};

const packTableOf = (header: readonly Cell[], count: StatedCount, words: StatedPackWords): PackTable | undefined => {
  if (header.some((cell) => named(cell.text, words.packCount))) return undefined;
  const pack = header.findIndex((cell) => named(cell.text, words.packPrice));
  const pieces = header.flatMap((cell, index) => (index !== pack && isPiecePrice(cell, count.unit, words) ? [index] : []));
  const piece = pieces.length === 1 ? pieces[0] : undefined;
  if (pack < 0 || piece === undefined) return undefined;
  return { piece, pack, ignored: [0, piece, pack, ...restatedColumns(header, pack, words)] };
};

/** The row's discounts: a percentage alone in a cell. Undefined when another column holds a number. */
const discountsOf = (cells: readonly Cell[], table: PackTable): number[] | undefined => {
  const others = cells.filter((cell, index) => !table.ignored.includes(index) && DIGIT.test(plain(cell.text)));
  const rates = others.map((cell) => PERCENT.exec(plain(cell.text))?.[1]);
  return rates.every((rate) => rate !== undefined) ? rates.map(Number) : undefined;
};

const sameMarks = (left: CellNumber, right: CellNumber): boolean => left.before === right.before && left.after === right.after;

const rowIssue = (row: Line, table: PackTable, count: StatedCount): StructureIssue[] => {
  const cells = cellsOf(row);
  const discounts = discountsOf(cells, table);
  const [pieceCell, packCell] = [cells[table.piece], cells[table.pack]];
  const price = pieceCell === undefined ? undefined : cellNumber(pieceCell);
  const amount = packCell === undefined ? undefined : cellNumber(packCell);
  if (discounts === undefined || price === undefined || amount === undefined || !sameMarks(price, amount)) return [];
  const exactCents = count.value * price.value * CENTS;
  const readings = [exactCents, ...discounts.map((rate) => (exactCents * (WHOLE - rate)) / WHOLE)];
  if (readings.some((cents) => roundedMatches(Math.round(amount.value * CENTS), cents, amount.decimals === 0))) return [];
  return [
    { offset: amount.offset, values: { written: amount.written, quantity: count.written, price: price.written, expected: shownExpected(amount, exactCents) } },
  ];
};

export const statedPackMismatches = (source: string, words: StatedPackWords): StructureIssue[] => {
  const lines = linesOf(source);
  const count = statedCountOf(lines, words);
  if (count === undefined) return [];
  return tablesOf(lines).flatMap(({ header, rows }) => {
    const table = packTableOf(cellsOf(header), count, words);
    return table === undefined ? [] : rows.flatMap((row) => rowIssue(row, table, count));
  });
};
