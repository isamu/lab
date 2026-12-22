import { sameMeasure, sameUnit, type Measured, type Tolerance } from "../facts/measures.ts";

// A bare number glossed in brackets in another unit ("lows around 50 (10°C)"), on a line that glosses its other values the same
// way ("70-85°F (21-29°C)"): the number has lost the unit the line writes before such a bracket, and the gloss converts back to it.

export type GlossGap = { readonly offset: number; readonly written: string; readonly unit: string };

const ROUNDING_SHARE = 0.02;
const HALF = 0.5;
const DECIMAL_BASE = 10;

/** The number right before the bracket: not part of a word, an amount, a range or a longer run of numbers. */
const BARE_BEFORE = /(?<![\p{L}\p{N}.,$£€¥\-–~/:])(?<number>\d+(?:\.\d+)?) ?$/u;

/** A capitalised word right before the number makes it a name's number (Route 62, Room 10), not a quantity. */
const isNameBefore = (before: string): boolean => /\s$/u.test(before) && /^\p{Lu}/u.test(before.trimEnd().split(/\s/u).at(-1) ?? "");

const lineStartOf = (source: string, offset: number): number => source.lastIndexOf("\n", offset - 1) + 1;

/** The measured value that opens a bracket right after a value and stands alone in it (10°C), or undefined. */
const bracketedAt = (source: string, end: number, byStart: ReadonlyMap<number, Measured>): Measured | undefined => {
  const open = source.charAt(end) === " " ? end + 1 : end;
  if (source.charAt(open) !== "(") return undefined;
  const inner = byStart.get(open + 1);
  return inner !== undefined && source.charAt(inner.end) === ")" ? inner : undefined;
};

/** A unit the line writes before a bracket glossing in the inner value's unit: "85°F (21-29°C)" gives °F for a °C gloss. */
const glossedUnitsOn = (source: string, measured: readonly Measured[], inner: Measured, lineStart: number): Measured[] =>
  measured.filter((outer) => {
    if (outer === inner || outer.start < lineStart || outer.dimension !== inner.dimension || sameUnit(outer, inner)) return false;
    const after = source.slice(outer.end, source.indexOf(")", outer.end) + 1);
    if (!/^ ?\(/u.test(after) || after.includes("\n")) return false;
    return measured.some((value) => value.start > outer.end && value.end <= outer.end + after.length && sameUnit(value, inner));
  });

const stepOf = (written: string, factor: number): number => HALF * DECIMAL_BASE ** -(written.split(".")[1]?.length ?? 0) * factor;

const agreesAs = (outer: Measured, written: string, inner: Measured, source: string): boolean => {
  const amount = Number(written);
  const candidate: Measured = { ...outer, amount, key: String(amount), decimals: written.split(".")[1]?.length ?? 0 };
  const innerWritten = source.slice(inner.start, inner.end).replace(/[^0-9.]/gu, "");
  const tolerance: Tolerance = {
    relative: ROUNDING_SHARE,
    absolute: stepOf(written, Math.min(...outer.factors)) + stepOf(innerWritten, Math.min(...inner.factors)),
  };
  return sameMeasure(candidate, inner, tolerance);
};

/** Bare numbers glossed in brackets in another unit, where the line glosses that unit's values the same way and the gloss converts back. */
export const glossGaps = (source: string, measured: readonly Measured[]): GlossGap[] => {
  const byStart = new Map(measured.map((value) => [value.start, value]));
  return measured.flatMap((inner): GlossGap[] => {
    const open = inner.start - 1;
    if (source.charAt(open) !== "(" || source.charAt(inner.end) !== ")") return [];
    const lineStart = lineStartOf(source, open);
    const bare = BARE_BEFORE.exec(source.slice(lineStart, open));
    const written = bare?.groups?.["number"];
    if (bare === null || written === undefined || isNameBefore(source.slice(lineStart, lineStart + bare.index))) return [];
    if (bracketedAt(source, lineStart + bare.index + written.length, byStart) !== inner) return [];
    const outer = glossedUnitsOn(source, measured, inner, lineStart).find((value) => agreesAs(value, written, inner, source));
    return outer === undefined ? [] : [{ offset: lineStart + bare.index, written, unit: outer.unit }];
  });
};
