import { QUOTATION_MARKS, quotedSpans } from "../quoted-span.ts";
import type { Span } from "../plugin.ts";
import type { Atom } from "./atom.ts";
import { coversOffset, overlapsAny, spanIndex, type SpanIndex } from "./spans.ts";
import { factKey } from "./fact-key.ts";
import { misopenedQuotes } from "./misopened-quotes.ts";

/** Where a reader looks, and how it says where it found something. */
export type TextInput = { readonly text: string; readonly source: string; readonly lineOf: (offset: number) => number };

/** A fact found in the text: where it is and its key. */
export type Found = Span & { readonly key: string };

export const atomsOf = (found: readonly Found[], kind: Atom["kind"], input: TextInput): Atom[] =>
  found.map((fact) => ({ kind, key: fact.key, text: input.source.slice(fact.start, fact.end), line: input.lineOf(fact.start) }));

const DIGIT = "[0-9０-９]";
const DATE_SEPARATOR = "[-/.／．]";

/** 2026/4/1, 2026-04-01, 2026.4.1: a year of four digits first, so the order is never in doubt. */
const NUMERIC_DATE = new RegExp(`(?<![0-9０-９])(${DIGIT}{4})${DATE_SEPARATOR}(${DIGIT}{1,2})${DATE_SEPARATOR}(${DIGIT}{1,2})(?![0-9０-９])`, "gu");

const MONTHS = 12;
const LAST_DAY = 31;
const PADDED = 2;

const dateKey = (year: string, month: string, day: string): string | undefined => {
  const [m, d] = [Number(month.normalize("NFKC")), Number(day.normalize("NFKC"))];
  if (m < 1 || m > MONTHS || d < 1 || d > LAST_DAY) return undefined;
  return [year.normalize("NFKC"), String(m).padStart(PADDED, "0"), String(d).padStart(PADDED, "0")].join("-");
};

/** Dates written in figures only, where the language's date reader did not already read a date. */
export const numericDates = (text: string, taken: SpanIndex): Found[] =>
  [...text.matchAll(NUMERIC_DATE)].flatMap((match) => {
    const key = dateKey(match[1] ?? "", match[2] ?? "", match[3] ?? "");
    const span = { start: match.index, end: match.index + match[0].length };
    return key === undefined || overlapsAny(taken, span) ? [] : [{ ...span, key }];
  });

/** A footnote mark `[^1]`, or the footnote itself `[^1]:`. */
const FOOTNOTE = /\[\^[^\]\s]+\]:?/gu;

export const footnotes = (text: string): Found[] =>
  [...text.matchAll(FOOTNOTE)].map((match) => ({ start: match.index, end: match.index + match[0].length, key: match[0] }));

/** 1,200 or 12.5 or ３: the digits, a thousands separator only between groups of three, and a decimal part. */
const NUMBER = /[0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?/gu;

const valueOf = (written: string): string => String(Number(written.normalize("NFKC").replace(/,/gu, "")));

/** What joins the two ends of a range written in figures: 2〜3分, 2-3 minutes, 2 – 3 minutes. */
const RANGE_MARK = /[ \t]?[〜～~\-‐－–—][ \t]?/uy;

/** The unit of the number a range mark right after end leads to, or undefined when no range opens there. */
const rangeUnitAt = (text: string, end: number, units: ReadonlyMap<number, string>): string | undefined => {
  RANGE_MARK.lastIndex = end;
  const mark = RANGE_MARK.exec(text);
  return mark === null ? undefined : units.get(end + mark[0].length);
};

/** Numbers no other reader took: written with no unit the language package knows, or with none at all. units: unitsByStart. */
export const bareNumbers = (input: TextInput, taken: SpanIndex, units: ReadonlyMap<number, string>): Atom[] =>
  [...input.text.matchAll(NUMBER)].flatMap((match): Atom[] => {
    if (coversOffset(taken, match.index)) return [];
    const value = valueOf(match[0]);
    const rangeUnit = rangeUnitAt(input.text, match.index + match[0].length, units);
    const atom: Atom = { kind: "number", key: `${value} `, text: match[0], line: input.lineOf(match.index), unitless: true, value };
    return [rangeUnit === undefined ? atom : { ...atom, rangeUnit }];
  });

/** A paragraph break: a quotation does not run over one, and reading paragraph by paragraph keeps each read short. */
const PARAGRAPH_BREAK = /\n[ \t]*\n/gu;

const paragraphsOf = (text: string): Span[] => {
  const breaks = [...text.matchAll(PARAGRAPH_BREAK)].map((match) => match.index);
  return [-1, ...breaks].map((from, index) => ({ start: from + 1, end: breaks[index] ?? text.length }));
};

/** The insides of a paragraph's quotations, in order: the paired marks, then a quotation opened with ” (”…”). */
const quotedInside = (paragraph: string): Span[] => {
  const paired = quotedSpans(paragraph, QUOTATION_MARKS);
  return [...paired, ...misopenedQuotes(paragraph, paired)].toSorted((left, right) => left.start - right.start);
};

/**
 * Quoted strings: 「」『』, “”, "" and ”” (a quotation opened with the closing mark). The key is what is inside, as one spelling: line breaks, runs of spaces and bold
 * marks are how it is written, not what it says. unseen: what a reader never sees (FactText.unseen).
 */
export const quotations = (input: TextInput, unseen: readonly Span[]): Atom[] =>
  paragraphsOf(input.text).flatMap((paragraph) =>
    quotedInside(input.text.slice(paragraph.start, paragraph.end)).flatMap((inner) => {
      const key = factKey(input.text, { start: paragraph.start + inner.start, end: paragraph.start + inner.end }, unseen).trim();
      const span = { start: paragraph.start + inner.start - 1, end: paragraph.start + inner.end + 1 };
      return key === "" ? [] : atomsOf([{ ...span, key }], "quote", input);
    }),
  );

const occurrences = (text: string, name: string): Span[] => {
  const found: Span[] = [];
  for (let at = text.indexOf(name); at !== -1; at = text.indexOf(name, at + name.length)) found.push({ start: at, end: at + name.length });
  return found;
};

/** The team's own names (chaff.yaml's `names:`), wherever they are written. Longer names first: "Acme Cloud" before "Acme". */
export const teamNames = (text: string, names: readonly string[]): Found[] => {
  const longestFirst = [...new Set(names.filter((name) => name !== ""))].toSorted((left, right) => right.length - left.length);
  return longestFirst
    .reduce<Found[]>((taken, name) => {
      const index = spanIndex(taken);
      const fresh = occurrences(text, name).filter((span) => !overlapsAny(index, span));
      return [...taken, ...fresh.map((span) => ({ ...span, key: name }))];
    }, [])
    .toSorted((left, right) => left.start - right.start);
};
