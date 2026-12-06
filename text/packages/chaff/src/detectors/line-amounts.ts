import type { ProseDocument } from "../plugin.ts";
import type { Amount } from "../structure/total.ts";
import { measuredAmounts, type MeasureMarks, type SummedMeasure } from "../structure/measured-amounts.ts";
import { withCompoundHours } from "../structure/compound-hours.ts";
import { timeLengths } from "../derived/time-lengths.ts";
import { measureUnitsOf } from "../facts/measure-units.ts";

export const patternsOf = (doc: ProseDocument, lexicon: string): string[] => (doc.lexicons[lexicon] ?? []).map((entry) => entry.pattern);

/** 合計の行で足す量の種類。換算の倍率は語彙表の weight。 */
const SUMMED_DIMENSIONS = ["unit-mass", "unit-volume", "unit-length"] as const;

/** 足す単位。零点のずれた単位（°F）は足せないので除く。 */
const summedMeasuresOf = (doc: ProseDocument): SummedMeasure[] =>
  measureUnitsOf(doc).filter((unit) => unit.zero === 0 && SUMMED_DIMENSIONS.some((dimension) => dimension === unit.dimension));

const positionedOf = (doc: ProseDocument, lexicon: string, position: "before" | "after"): string[] =>
  (doc.lexicons[lexicon] ?? []).filter((entry) => (entry.position ?? "before") === position).map((entry) => entry.pattern);

const measureMarksOf = (doc: ProseDocument): MeasureMarks => ({
  roughBefore: positionedOf(doc, "approximate-marker", "before"),
  roughAfter: positionedOf(doc, "approximate-marker", "after"),
  connectors: patternsOf(doc, "range-connector"),
  perMarks: patternsOf(doc, "measure-per-mark"),
});

const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;

const timeUnitsOf = (doc: ProseDocument, seconds: number): string[] =>
  (doc.lexicons["unit-time"] ?? []).filter((entry) => entry.weight === seconds).map((entry) => entry.pattern);

/** 時間と分を続けて書いた長さ（9時間30分）を一つの量にする。単位は unit-time、半（7時間半）は length-half から取る。 */
const compoundHoursOf = (doc: ProseDocument, amounts: readonly Amount[]): Amount[] => {
  const hourUnits = timeUnitsOf(doc, SECONDS_PER_HOUR);
  const lengths = timeLengths(doc.source, {
    hourUnits,
    minuteUnits: timeUnitsOf(doc, SECONDS_PER_MINUTE),
    halves: patternsOf(doc, "length-half"),
    numberWords: [],
  });
  return withCompoundHours(amounts, lengths, hourUnits);
};

/** 表と箇条書きの合計で足す数量。金額と助数詞の数に、単位の付いた量（300 mg、0.5 g）を加え、時間と分の長さを一つにする。 */
export const lineAmountsOf = (doc: ProseDocument, amounts: readonly Amount[]): Amount[] =>
  compoundHoursOf(
    doc,
    [...amounts, ...measuredAmounts(doc.source, summedMeasuresOf(doc), measureMarksOf(doc), amounts)].toSorted((left, right) => left.offset - right.offset),
  );
