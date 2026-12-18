// Capitals that are a label, an era, a code or an operator by the shape they stand in: SI 2013/3134, Regulation CC, 312 BC,
// XYZ#8756, CC/FS1a, "one" OR "two", Goldman & Co. LLC. Each counts only in that shape; alone the letters are still an
// acronym. The words come from the language's lexicons. Pure.
import { escapeRegExp } from "../orthography.ts";
import type { Span } from "../plugin.ts";

export type FixedShapeWords = {
  /** Series cited by year and number (SI 2013/3134). */
  readonly instruments: readonly string[];
  /** Labels followed by letters alone (Regulation CC). */
  readonly letteredLabels: readonly string[];
  /** Eras beside a year (5623 AD). */
  readonly eras: readonly string[];
  /** Operators between the terms of a search string. */
  readonly operators: readonly string[];
  /** Legal forms after the dotted end of a name (& Co. LLC). */
  readonly legalForms: readonly string[];
};

const START = String.raw`(?<![\p{L}\p{N}_&/-])`;
const END = String.raw`(?![\p{L}\p{N}_&/-])`;

const oneOf = (words: readonly string[]): string =>
  words.length === 0
    ? "(?!)"
    : `(?:${words
        .toSorted((left, right) => right.length - left.length)
        .map(escapeRegExp)
        .join("|")})`;

/** A catalogue or a form number with the letters in it (XYZ#8756, CC/FS1a). */
const CODES = [new RegExp(String.raw`${START}[A-Z]{2,6}#\d[\w-]*`, "gu"), new RegExp(String.raw`${START}[A-Z]{2,6}/[A-Z]{1,4}\d[A-Za-z0-9]*${END}`, "gu")];

const shapesOf = (words: FixedShapeWords): readonly RegExp[] => [
  new RegExp(String.raw`${START}${oneOf(words.instruments)}\s{1,8}(?:19|20)\d{2}/\d+`, "gu"),
  new RegExp(String.raw`(?<=${START}${oneOf(words.letteredLabels)}\s{1,8})[A-Z]{2}${END}`, "gu"),
  new RegExp(String.raw`(?<=${START}\d{1,5}\s{1,8})${oneOf(words.eras)}${END}`, "gu"),
  new RegExp(String.raw`(?<=["”'’)]\s{1,8})${oneOf(words.operators)}(?=\s{1,8}["“'‘(])`, "gu"),
  new RegExp(String.raw`(?<=&\s{1,8}\p{Lu}\p{Ll}{1,10}\.,?\s{1,8})${oneOf(words.legalForms)}${END}`, "gu"),
  ...CODES,
];

/** Where the source writes capitals in one of the shapes. A line break may stand between the parts. */
export const fixedShapeSpans = (source: string, words: FixedShapeWords): Span[] =>
  shapesOf(words).flatMap((shape) => [...source.matchAll(shape)].map((match) => ({ start: match.index, end: match.index + match[0].length })));
