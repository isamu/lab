import type { Lexicon, Span, StructurePatterns } from "../plugin.ts";
import { exactly, isAtMost, powerBetween } from "./exact-number.ts";
import { GAP, LATIN_LETTER, matchAt, NUMBER, wordsPattern } from "./number-pattern.ts";
import { scaleReader, type Scale, type ScaleReader } from "./number-scale.ts";
import type { ReadingText } from "./reading-text.ts";

/** A quantity as the language package read it: its value and unit. */
export type Quantity = { readonly value: number; readonly unit: string };

/** The number as compare keys it. */
export type NumberReading = {
  readonly value: string;
  readonly unit?: string | undefined;
  /** The value without what stands around it: the 2 of $2 million. */
  readonly bareValue: string;
  /** Where the digits and their magnitude end in the source. */
  readonly end: number;
  readonly opensRange?: boolean;
};

export type NumberReader = {
  /** A quantity the structure reader found, or undefined for one that is part of another number (the 万円 of **2**万円). start is an offset of the source. */
  readonly quantity: (span: Span, read: Quantity) => NumberReading | undefined;
  /** A number it did not take. */
  readonly bare: (start: number, written: string) => NumberReading;
  /** Where the words and letters of magnitude stand in the source: the M of $2M is part of a number, not a name. */
  readonly scaleWords: readonly Span[];
};

export type NumberWords = {
  /** Words that join two quantities (2 to 3 minutes), beside the marks. */
  readonly joiners: Lexicon;
  /** million, 兆: weight is what the word multiplies by. */
  readonly magnitudes: Lexicon;
  /** The M of $2M. */
  readonly letters: Lexicon;
};

export type NumberInput = {
  readonly source: string;
  readonly reading: ReadingText;
  readonly structure: StructurePatterns | undefined;
  /** What the structure reader found and compare counts, by its offset in the source. */
  readonly quantities: ReadonlyMap<number, Quantity>;
  /** Whether another reader took what stands at an offset of the source. */
  readonly isTaken: (start: number) => boolean;
  readonly words: NumberWords;
};

/** A number in the reading text, as far as what stands around it has been read. */
type Figure = {
  readonly start: number;
  readonly end: number;
  readonly digits: string;
  readonly scale: Scale | undefined;
  readonly unit: string | undefined;
  /** The unit stands before the digits ($3), so nothing after them is one. */
  readonly isUnitBefore: boolean;
  readonly bareValue: string;
  /** The value the structure reader gives, where it is not the digits times a power of ten. */
  readonly ownValue?: string;
  readonly opensRange?: boolean;
};

const MARKS = ["〜", "～", "~", "-", "‐", "－", "–", "—"];
const DIGIT = /[0-9０-９]/u;
const LINE_OR_DIGIT = /[\n0-9０-９]/u;
/** How far before a number a currency, and after it a unit, is looked for. */
const REACH_BEFORE = 4;
const REACH_AFTER = 24;
/** The space after a number and the first character of its unit. */
const UNIT_OPENING = 2;
/** $3 to $2 million falls from 3 million; $800–1 million starts at 800: ten times the end's digits is the limit. */
const SAME_SCALE_POWER = 1;

const endOf = (figure: Figure): number => figure.end + (figure.scale?.length ?? 0);
const valueOf = (figure: Figure): string => figure.ownValue ?? exactly(figure.digits, figure.scale?.power);

/** Whether the source has the same characters in the same places from one place of the reading text to another. */
const isIntact = (input: NumberInput, from: number, to: number): boolean => {
  const { text, sourceOf } = input.reading;
  const [start, seen] = [sourceOf(from), text.slice(from, to)];
  return input.source.slice(start, start + seen.length) === seen;
};

const unitStandsBefore = (text: string, start: number, unit: string): boolean =>
  text
    .slice(Math.max(0, start - unit.length - 1), start)
    .trimEnd()
    .endsWith(unit);

type Digits = Pick<Figure, "start" | "end" | "digits" | "scale">;

/** The unit the structure reader finds for the digits with only what stands before and after them on their line, no magnitude between. */
const unitBeside = (input: NumberInput, { start, end, digits, scale }: Digits): string => {
  const { text } = input.reading;
  const scaleEnd = end + (scale?.length ?? 0);
  const before =
    text
      .slice(Math.max(0, start - REACH_BEFORE), start)
      .split(LINE_OR_DIGIT)
      .at(-1) ?? "";
  const after = text.slice(scaleEnd, scaleEnd + REACH_AFTER).split("\n", 1)[0] ?? "";
  const found = input.structure?.quantities(`${before}${exactly(digits)}${after}`).find((quantity) => quantity.start === before.length);
  return String(found?.attrs["unit"] ?? "").normalize("NFKC");
};

/** The unit of a number the structure reader could not see whole: marks of bold, a line break or a word of magnitude stand between the two. */
const hiddenUnit = (input: NumberInput, figure: Digits): string | undefined => {
  const isHiddenAfter = figure.scale !== undefined || !isIntact(input, figure.start, figure.end + UNIT_OPENING);
  if (!isHiddenAfter && isIntact(input, Math.max(0, figure.start - REACH_BEFORE), figure.start)) return undefined;
  const unit = unitBeside(input, figure);
  // Marks before a number hide a currency there, not the word after it: 「**第一**\\n２の次に」 counts nothing.
  return unit !== "" && (isHiddenAfter || unitStandsBefore(input.reading.text, figure.start, unit)) ? unit : undefined;
};

/** A number the structure reader read whole (2万円), or all but its word of magnitude (the $3 of $3 million). */
const readFigure = (text: string, scales: ScaleReader, digits: Digits, quantity: Quantity): Figure => {
  const isUnitBefore = unitStandsBefore(text, digits.start, quantity.unit);
  const beside = scales.at(text, digits.end, digits.digits, isUnitBefore ? quantity.unit : undefined);
  const power = powerBetween(quantity.value, Number(exactly(digits.digits)));
  const own = { ...digits, unit: quantity.unit, isUnitBefore };
  if (power === undefined) return { ...own, bareValue: String(quantity.value), ownValue: String(quantity.value) };
  const scale = power === 0 ? beside : { power, length: beside?.power === power ? beside.length : 0 };
  return { ...own, scale, bareValue: exactly(digits.digits, power) };
};

/** A number with its unit and magnitude, before the other end of a range is asked. */
const figureOf = (input: NumberInput, scales: ScaleReader, start: number, written: string): Figure => {
  const { text, sourceOf } = input.reading;
  const digits = { start, end: start + written.length, digits: written, scale: undefined };
  const quantity = input.quantities.get(sourceOf(start));
  if (quantity !== undefined) return readFigure(text, scales, digits, quantity);
  const scale = scales.at(text, digits.end, written, undefined);
  const unit = hiddenUnit(input, { ...digits, scale });
  const isUnitBefore = unit !== undefined && unitStandsBefore(text, start, unit);
  const letter = scale === undefined && isUnitBefore ? scales.at(text, digits.end, written, unit) : undefined;
  return { ...digits, scale: scale ?? letter, unit, isUnitBefore, bareValue: exactly(written) };
};

type Joined = { readonly start: number; readonly isTight: boolean };

/** Where the other end of the range a number opens would start. A digit glued to a letter is part of a name (A2 — 3 minutes). */
const joinedAfter = (text: string, joiner: RegExp, opening: Figure): Joined | undefined => {
  if (opening.unit === undefined && LATIN_LETTER.test(text.charAt(opening.start - 1))) return undefined;
  const joined = matchAt(joiner, text, endOf(opening))?.[0];
  if (joined === undefined) return undefined;
  const next = endOf(opening) + joined.length;
  const isTight = MARKS.includes(joined);
  if (!opening.isUnitBefore || opening.unit === undefined || !text.startsWith(opening.unit, next)) return { start: next, isTight };
  // $2–$3 million writes the unit before both ends.
  const afterUnit = next + opening.unit.length;
  return { start: afterUnit + (/[ \t\u3000]/u.test(text.charAt(afterUnit)) ? 1 : 0), isTight };
};

/** The end of $2–3 million is in dollars too. "$5 to 3 people" is not a range of dollars. */
const closingOf = (text: string, scales: ScaleReader, opening: Figure, closing: Figure, isTight: boolean): Figure => {
  if (!opening.isUnitBefore || closing.unit !== undefined) return closing;
  const scale = closing.scale ?? scales.at(text, closing.end, closing.digits, opening.unit);
  return scale === undefined && !isTight ? closing : { ...closing, scale, unit: opening.unit, isUnitBefore: true };
};

/** 2〜3万円 writes 万 once for both ends, 800〜1万円 for its end only. */
const sharesScale = (opening: Figure, closing: Figure): boolean =>
  opening.scale === undefined &&
  closing.scale !== undefined &&
  (isAtMost(exactly(opening.digits, closing.scale.power), valueOf(closing)) || isAtMost(exactly(opening.digits), exactly(closing.digits, SAME_SCALE_POWER)));

const openingOf = (opening: Figure, closing: Figure): Figure => {
  const scale = sharesScale(opening, closing) && closing.scale !== undefined ? { power: closing.scale.power, length: 0 } : opening.scale;
  if (opening.unit !== undefined || closing.unit === undefined) return { ...opening, scale };
  return { ...opening, scale, unit: closing.unit, opensRange: true };
};

/** Every number of the text, by where it starts. The ends of a range are read together: each may write what the other leaves out. */
const figuresOf = (input: NumberInput, scales: ScaleReader): ReadonlyMap<number, Figure> => {
  const { text, sourceOf } = input.reading;
  const joiner = new RegExp(`${GAP}(?:${wordsPattern([...MARKS, ...input.words.joiners.map((entry) => entry.pattern)])})${GAP}`, "iuy");
  const isCounted = (start: number): boolean => input.quantities.has(sourceOf(start)) || !input.isTaken(sourceOf(start));
  // 49*728*4: marks of bold between digits would join three numbers into one.
  const found = [...text.matchAll(NUMBER)].filter((match) => isCounted(match.index) && isIntact(input, match.index, match.index + match[0].length));
  const figures = new Map(found.map((match) => [match.index, figureOf(input, scales, match.index, match[0])]));
  [...figures.keys()].forEach((start) => {
    const opening = figures.get(start);
    const joined = opening === undefined ? undefined : joinedAfter(text, joiner, opening);
    const end = joined === undefined ? undefined : figures.get(joined.start);
    if (opening === undefined || joined === undefined || end === undefined) return;
    const closing = closingOf(text, scales, opening, end, joined.isTight);
    figures.set(joined.start, closing).set(start, openingOf(opening, closing));
  });
  return figures;
};

/** Reads what each number counts, and how many: its unit, its magnitude, and what the other end of a range says of both. */
export const numberReader = (input: NumberInput): NumberReader => {
  const { text, at, sourceOf } = input.reading;
  const figures = figuresOf(input, scaleReader(input.words.magnitudes, input.words.letters, input.structure));
  const endInSource = (offset: number): number => sourceOf(offset - 1) + 1;
  const readingOf = (figure: Figure): NumberReading => ({
    value: valueOf(figure),
    unit: figure.unit,
    bareValue: figure.bareValue,
    end: endInSource(endOf(figure)),
    ...(figure.opensRange === true ? { opensRange: true } : {}),
  });
  return {
    scaleWords: [...figures.values()].flatMap((figure) =>
      figure.scale === undefined || figure.scale.length === 0 ? [] : [{ start: sourceOf(figure.end), end: endInSource(endOf(figure)) }],
    ),
    quantity: (span, found) => {
      const start = at(span.start);
      const figure = figures.get(start);
      if (figure !== undefined) return readingOf(figure);
      const isRest = start > 0 && DIGIT.test(text.charAt(start - 1)) && !DIGIT.test(text.charAt(start));
      return isRest ? undefined : { value: String(found.value), unit: found.unit, bareValue: String(found.value), end: span.end };
    },
    bare: (start, written) => {
      const figure = figures.get(at(start));
      return figure?.digits === written ? readingOf(figure) : { value: exactly(written), bareValue: exactly(written), end: start + written.length };
    },
  };
};
