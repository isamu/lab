import type { Lexicon, Span, StructurePatterns } from "../plugin.ts";
import { exactly, isAtMost, powerBetween } from "./exact-number.ts";
import { digitOffset, GAP, isNounAfter, LATIN_LETTER, matchAt, NUMBER, wordsPattern } from "./number-pattern.ts";
import { numberRunAt, type NumberRun } from "./number-run.ts";
import { spelledOpening } from "./spelled-opening.ts";
import { scaleReader, type OpensWord, type Scale, type ScaleReader, type ScaleWords } from "./number-scale.ts";
import type { ReadingText } from "./reading-text.ts";
import { coversOffset, spanIndex } from "./spans.ts";

/** A quantity as the language package read it: its value and unit. */
export type Quantity = { readonly value: number; readonly unit: string };

/** The number as compare keys it. */
export type NumberReading = {
  readonly value: string;
  readonly unit?: string | undefined;
  /** The value without what stands around it: the 2 of $2 million. */
  readonly bareValue: string;
  /** Where the digits start in the source, and where they and their magnitude end. */
  readonly start: number;
  readonly end: number;
  readonly opensRange?: boolean;
};

export type NumberReader = {
  /** A quantity the structure reader found, or undefined for one that is part of another number (the 万円 of **2**万円). start is an offset of the source. */
  readonly quantity: (span: Span, read: Quantity) => NumberReading | undefined;
  /** A number it did not take, or undefined for one that is part of another number (the 5 of 2万5千). */
  readonly bare: (start: number, written: string) => NumberReading | undefined;
  /** Openings of ranges in words that no other reader takes: the 二 of 二〜三分. */
  readonly spelled: readonly NumberReading[];
  /** Where the words and letters of magnitude stand in the source: the M of $2M is part of a number, not a name. */
  readonly scaleWords: readonly Span[];
};

export type NumberWords = ScaleWords & {
  /** Words that join two quantities (2 to 3 minutes), beside the marks. */
  readonly joiners: Lexicon;
  /** "between … and": and joins two quantities only behind between. */
  readonly rangeFrames: Lexicon;
  /** The 、 of 2、3分: two numbers in a row that say about how many. */
  readonly approximateMarks: Lexicon;
  /** 図 or 表: the number after it is a label. */
  readonly numberLabels: Lexicon;
  /** The 余 of 20余名, between a number and its unit. */
  readonly excessMarks: Lexicon;
};

export type NumberInput = {
  readonly source: string;
  readonly reading: ReadingText;
  readonly structure: StructurePatterns | undefined;
  /** What the structure reader found and compare counts, by its offset in the source. */
  readonly quantities: ReadonlyMap<number, Quantity>;
  /** Whether another reader took what stands at an offset of the source. */
  readonly isTaken: (start: number) => boolean;
  /** Where the word that starts at an offset of the source ends, as the tagger splits the text. */
  readonly wordEnds: ReadonlyMap<number, number>;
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
  /** Where a number of several magnitudes ends: the end of 2万5千. */
  readonly runEnd?: number;
  /** Where its unit ends, for the report. */
  readonly shownEnd?: number;
  readonly opensRange?: boolean;
};

const MARKS = ["〜", "～", "~", "-", "‐", "\u2011", "－", "–", "—"];
const LINE_OR_DIGIT = /[\n0-9０-９]/u;
/** How far before a number a currency, and after it a unit, is looked for. */
const REACH_BEFORE = 4;
const REACH_AFTER = 24;
const REACH_FRAME = 20;
const FRAME_GAP = " … ";
/** Digits a structure reader may not read as they are written: ２．５, １，０００, .5. */
const ODD_FIGURE = /(?:^\.)|[．，]/u;
const FULL_WIDTH = /[０-９]/u;
const DIGIT = /[0-9０-９]/u;
/** A unit no paragraph number has after it: minutes, $. 「２ 次に」 is a full-width number and a word. */
const PLAIN_UNIT = /^(?:[A-Za-z]|\p{Sc})/u;
/** The currency again before the end of a range, in whatever spelling: US$2–US$3 million, ￥2〜￥3万. */
const CURRENCY_AGAIN = /[A-Z]{0,3}\p{Sc}[ \t\u3000]?/uy;
/** $3 to $2 million falls from 3 million; $800–1 million starts at 800: ten times the end's digits is the limit. */
const SAME_SCALE_POWER = 1;

const endOf = (figure: Figure): number => figure.runEnd ?? figure.end + (figure.scale?.length ?? 0);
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
    .normalize("NFKC")
    .endsWith(unit);

type Digits = Pick<Figure, "start" | "end" | "digits" | "scale">;

const excessAt = (input: NumberInput, at: number): boolean => input.words.excessMarks.some((entry) => input.reading.text.startsWith(entry.pattern, at));

/** What the structure reader finds for a number when it is given only the text beside it, in plain digits. end: where it ends in the reading text. */
const askedAgain = (
  input: NumberInput,
  { start, digits }: Pick<Figure, "start" | "digits">,
  textAfter: number,
): (Quantity & { readonly end: number }) | undefined => {
  const { text } = input.reading;
  const before =
    text
      .slice(Math.max(0, start - REACH_BEFORE), start)
      .split(LINE_OR_DIGIT)
      .at(-1) ?? "";
  const after = text.slice(textAfter, textAfter + REACH_AFTER).split("\n", 1)[0] ?? "";
  const excess = input.words.excessMarks.find((entry) => after.startsWith(entry.pattern))?.pattern;
  if (excess !== undefined) return askedAgain(input, { start, digits }, textAfter + excess.length);
  const opening = `${before}${exactly(digits)}`;
  const found = input.structure?.quantities(`${opening}${after}`).find((quantity) => quantity.start === before.length);
  const unit = String(found?.attrs["unit"] ?? "").normalize("NFKC");
  if (found === undefined || unit === "") return undefined;
  // Some readers end a quantity before its unit.
  const unitAt = after.indexOf(unit);
  const length = Math.max(found.end - opening.length, unitAt === -1 ? 0 : unitAt + unit.length);
  return { value: Number(found.attrs["value"]), unit, end: textAfter + length };
};

const isOddlySpelled = (digits: string, unit: string): boolean => ODD_FIGURE.test(digits) || (FULL_WIDTH.test(digits) && PLAIN_UNIT.test(unit));

/**
 * A quantity the structure reader could not see whole: marks of bold or a line break stand inside it, or its digits are
 * written in a way it does not read. Elsewhere its silence is an answer: the ２ of 「２ 次に」 numbers a paragraph.
 */
const hiddenQuantity = (input: NumberInput, digits: Digits): Quantity | undefined => {
  const { text } = input.reading;
  const isPlain = !ODD_FIGURE.test(digits.digits) && !FULL_WIDTH.test(digits.digits);
  if (isPlain && !excessAt(input, digits.end) && isIntact(input, Math.max(0, digits.start - REACH_BEFORE), digits.end + REACH_AFTER)) return undefined;
  const found = askedAgain(input, digits, digits.end);
  if (found === undefined) return undefined;
  const from = unitStandsBefore(text, digits.start, found.unit) ? Math.max(0, digits.start - found.unit.length - 1) : digits.start;
  return excessAt(input, digits.end) || isOddlySpelled(digits.digits, found.unit) || !isIntact(input, from, found.end) ? found : undefined;
};

/** A number the structure reader read whole (2万円), or all but its word of magnitude (the $3 of $3 million). */
const readFigure = (text: string, scales: ScaleReader, digits: Digits, quantity: Quantity): Figure => {
  const isUnitBefore = unitStandsBefore(text, digits.start, quantity.unit);
  const beside = scales.at(text, digits.end, digits.digits, isUnitBefore ? quantity.unit : undefined);
  const exact = exactly(digits.digits);
  // A structure reader takes a limited run of digits: $12,345,678,901,234 comes back without its end.
  const power = exact.startsWith(String(quantity.value)) ? 0 : powerBetween(quantity.value, Number(exact));
  const own = { ...digits, unit: quantity.unit, isUnitBefore };
  if (power === undefined) return { ...own, bareValue: String(quantity.value), ownValue: String(quantity.value) };
  const scale = power === 0 ? beside : { power, length: beside?.power === power ? beside.length : 0 };
  return { ...own, scale, bareValue: exactly(digits.digits, power) };
};

/** 2万5千円: one amount, whatever pieces of it the structure reader took. */
const runFigure = (input: NumberInput, digits: Digits, run: NumberRun): Figure => {
  const value = String(run.value);
  const found = askedAgain(input, { ...digits, digits: value }, run.end);
  const own = { ...digits, unit: found?.unit, bareValue: value, ownValue: value, runEnd: run.end };
  const isUnitBefore = found !== undefined && unitStandsBefore(input.reading.text, digits.start, found.unit);
  return { ...own, isUnitBefore, ...(found === undefined || isUnitBefore ? {} : { shownEnd: found.end }) };
};

/** A number with its unit and magnitude, before the other end of a range is asked. */
const figureOf = (input: NumberInput, scales: ScaleReader, start: number, written: string): Figure => {
  const { text, sourceOf } = input.reading;
  const digits = { start, end: start + written.length, digits: written, scale: undefined };
  const read = input.quantities.get(sourceOf(start + digitOffset(written)));
  // .5 percent: the structure reader read its 5.
  const quantity =
    read === undefined || digitOffset(written) === 0 ? (read ?? hiddenQuantity(input, digits)) : { value: Number(exactly(written)), unit: read.unit };
  if (quantity !== undefined) return readFigure(text, scales, digits, quantity);
  const scale = scales.at(text, digits.end, written, undefined);
  // 3 million minutes: the unit stands behind a word the structure reader does not count with.
  const unit = scale === undefined ? undefined : askedAgain(input, digits, digits.end + scale.length)?.unit;
  return { ...digits, scale, unit, isUnitBefore: unit !== undefined && unitStandsBefore(text, start, unit), bareValue: exactly(written) };
};

/** The text right before a number and its currency ends with the word that opens a frame: between $2 and $3. */
const frameJoiner = (text: string, frames: Lexicon, opening: Figure): RegExp | undefined => {
  const before = text.slice(Math.max(0, opening.start - REACH_FRAME), opening.start);
  const frame = frames
    .map((entry) => entry.pattern.split(FRAME_GAP))
    .find(([lead]) => lead !== undefined && new RegExp(`(?:${wordsPattern([lead])})[ \\t]+(?:[A-Z]{0,3}\\p{Sc}?[ \\t]?)$`, "iu").test(before));
  return frame?.[1] === undefined ? undefined : new RegExp(`${GAP}(?:${wordsPattern([frame[1]])})${GAP}`, "iuy");
};

/** The 3 of 2、3、4分 is one of a list, and the 2 of 1万2、3千円 the end of a longer number. */
const isPartOfMore = (input: NumberInput, before: string): boolean => {
  const last = before.slice(-1);
  const isListed = input.words.approximateMarks.some((entry) => entry.pattern === last) && DIGIT.test(before.slice(-2));
  return isListed || input.structure?.number?.(last) !== undefined;
};

/** 2、3分 is two or three minutes; 2、5分 is a list, and the 2 of 図2、3分 a label. */
const isApproximate = (input: NumberInput, opening: Figure, closing: Figure): boolean => {
  const { text } = input.reading;
  const before = text.slice(Math.max(0, opening.start - REACH_BEFORE), opening.start);
  const [first, second] = [exactly(opening.digits), exactly(closing.digits)];
  return (
    [first, second].every((digits) => digits.length === 1) &&
    Number(second) === Number(first) + 1 &&
    [opening.unit, opening.scale].every((part) => part === undefined) &&
    closing.unit !== undefined &&
    !LATIN_LETTER.test(before.slice(-1)) &&
    !isPartOfMore(input, before) &&
    !input.words.numberLabels.some((entry) => entry.position === "before" && before.trimEnd().endsWith(entry.pattern))
  );
};

type Joined = { readonly start: number; readonly isTight: boolean };

/** Where the other end of the range a number opens would start. A digit glued to a letter is part of a name (A2 — 3 minutes). */
const joinedAfter = (text: string, joiner: RegExp, opening: Figure): Joined | undefined => {
  if (opening.unit === undefined && LATIN_LETTER.test(text.charAt(opening.start - 1))) return undefined;
  const joined = matchAt(joiner, text, endOf(opening))?.[0];
  if (joined === undefined) return undefined;
  const next = endOf(opening) + joined.length;
  const isTight = MARKS.includes(joined.trim());
  if (!opening.isUnitBefore || opening.unit === undefined) return { start: next, isTight };
  const symbol = matchAt(CURRENCY_AGAIN, text, next)?.[0].length;
  if (symbol !== undefined) return { start: next + symbol, isTight };
  const afterUnit = next + (text.startsWith(opening.unit, next) ? opening.unit.length : 0);
  return { start: afterUnit + (/[ \t\u3000]/u.test(text.charAt(afterUnit)) ? 1 : 0), isTight };
};

type RangeText = { readonly text: string; readonly scales: ScaleReader; readonly continuations: Lexicon };

/** The end of $2–3 million is in dollars too, and of $2 to 3 million where no word says what it counts. */
const closingOf = ({ text, scales, continuations }: RangeText, opening: Figure, closing: Figure, isTight: boolean): Figure => {
  if (!opening.isUnitBefore || closing.unit !== undefined) return closing;
  const scale = closing.scale ?? scales.at(text, closing.end, closing.digits, opening.unit);
  const isOther = !isTight && (scale === undefined || isNounAfter(continuations, text, closing.end + scale.length));
  return isOther ? closing : { ...closing, scale, unit: opening.unit, isUnitBefore: true };
};

/** One name for each currency, so that $ and dollars are the same; any other unit is itself. */
type CurrencyOf = (unit: string) => string;

/** 2〜3万円 writes 万 once for both ends, 800〜1万円 for its end only. */
const sharesScale = (opening: Figure, closing: Figure, currencyOf: CurrencyOf): boolean =>
  opening.scale === undefined &&
  opening.runEnd === undefined &&
  closing.scale !== undefined &&
  (opening.unit === undefined || (closing.unit !== undefined && currencyOf(opening.unit) === currencyOf(closing.unit))) &&
  (isAtMost(exactly(opening.digits, closing.scale.power), valueOf(closing)) || isAtMost(exactly(opening.digits), exactly(closing.digits, SAME_SCALE_POWER)));

const openingOf = (opening: Figure, closing: Figure, currencyOf: CurrencyOf): Figure => {
  const scale = sharesScale(opening, closing, currencyOf) && closing.scale !== undefined ? { power: closing.scale.power, length: 0 } : opening.scale;
  if (opening.unit !== undefined || closing.unit === undefined) return { ...opening, scale };
  return { ...opening, scale, unit: closing.unit, opensRange: true };
};

type Readers = { readonly input: NumberInput; readonly scales: ScaleReader; readonly opensWord: OpensWord };

/** Every number of the text, by where it starts, each read alone. */
const singleFigures = ({ input, scales, opensWord }: Readers): Map<number, Figure> => {
  const { text, sourceOf } = input.reading;
  const isCounted = (match: RegExpExecArray): boolean => {
    const digit = sourceOf(match.index + digitOffset(match[0]));
    return input.quantities.has(digit) || !input.isTaken(digit);
  };
  // 49*728*4: marks of bold between digits would join three numbers into one.
  const found = [...text.matchAll(NUMBER)].filter((match) => isCounted(match) && isIntact(input, match.index, match.index + match[0].length));
  const figures = new Map<number, Figure>();
  const read = { to: 0 };
  found.forEach((match) => {
    if (match.index < read.to) return;
    const digits = { start: match.index, end: match.index + match[0].length, digits: match[0], scale: undefined };
    const run = numberRunAt(text, match.index, input.structure, opensWord);
    figures.set(match.index, run === undefined ? figureOf(input, scales, match.index, match[0]) : runFigure(input, digits, run));
    read.to = run?.end ?? read.to;
  });
  return figures;
};

const currencyReader = (currencies: Lexicon): CurrencyOf => {
  const groups = new Map(currencies.map((entry) => [entry.pattern.normalize("NFKC"), entry.group]));
  return (unit) => groups.get(unit) ?? unit;
};

/** The ends of a range are read together: each may write what the other leaves out. */
const figuresOf = (readers: Readers): ReadonlyMap<number, Figure> => {
  const { input, scales } = readers;
  const { text } = input.reading;
  const { joiners, rangeFrames, approximateMarks, continuations, currencies } = input.words;
  const joiner = new RegExp(`${GAP}(?:${wordsPattern([...MARKS, ...joiners.map((entry) => entry.pattern)])})${GAP}`, "iuy");
  const approximate = approximateMarks.length === 0 ? undefined : new RegExp(wordsPattern(approximateMarks.map((entry) => entry.pattern)), "uy");
  const currencyOf = currencyReader(currencies);
  const figures = singleFigures(readers);
  const pairOf = (opening: Figure): { readonly joined: Joined; readonly end: Figure } | undefined => {
    const framed = frameJoiner(text, rangeFrames, opening);
    const joined = joinedAfter(text, joiner, opening) ?? (framed === undefined ? undefined : joinedAfter(text, framed, opening));
    const listed = joined === undefined && approximate !== undefined ? joinedAfter(text, approximate, opening) : undefined;
    const end = figures.get((joined ?? listed)?.start ?? -1);
    if (end === undefined) return undefined;
    if (joined !== undefined) return { joined, end };
    return listed !== undefined && isApproximate(input, opening, end) ? { joined: listed, end } : undefined;
  };
  [...figures.keys()].forEach((start) => {
    const opening = figures.get(start);
    const pair = opening === undefined ? undefined : pairOf(opening);
    if (opening === undefined || pair === undefined) return;
    const closing = closingOf({ text, scales, continuations }, opening, pair.end, pair.joined.isTight);
    figures.set(pair.joined.start, closing).set(start, openingOf(opening, closing, currencyOf));
  });
  return figures;
};

/** The openings in words of ranges whose end the structure reader took: the 二 of 二〜三分. */
const spelledOpenings = (input: NumberInput): NumberReading[] => {
  const { text, at, sourceOf } = input.reading;
  const number = input.structure?.number;
  if (number === undefined) return [];
  const rangeMarks = wordsPattern(MARKS);
  const approximateMarks = wordsPattern(input.words.approximateMarks.map((entry) => entry.pattern));
  const startsWord = (start: number): boolean => input.wordEnds.has(sourceOf(start)) && !input.isTaken(sourceOf(start));
  return [...input.quantities].flatMap(([start, { value, unit }]): NumberReading[] => {
    const found = spelledOpening({ text, closing: { start: at(start), value }, number, rangeMarks, approximateMarks, startsWord });
    if (found === undefined) return [];
    const own = String(found.value);
    return [{ value: own, unit, bareValue: own, start: sourceOf(found.start), end: sourceOf(found.end - 1) + 1, opensRange: true }];
  });
};

/** Reads what each number counts, and how many: its unit, its magnitude, and what the other end of a range says of both. */
export const numberReader = (input: NumberInput): NumberReader => {
  const { text, at, sourceOf } = input.reading;
  // 2百名: the structure reader took 百名 for a quantity, so 百 is a number although 百名 is one word.
  const isCounted = (start: number): boolean => DIGIT.test(text.charAt(start - 1)) && input.quantities.has(sourceOf(start));
  const opensWord = (start: number, end: number): boolean => !isCounted(start) && (input.wordEnds.get(sourceOf(start)) ?? 0) > sourceOf(end - 1) + 1;
  const figures = figuresOf({ input, scales: scaleReader(input.words, input.structure, opensWord), opensWord });
  const scaleWords = [...figures.values()].flatMap((figure) =>
    endOf(figure) === figure.end ? [] : [{ start: sourceOf(figure.end), end: sourceOf(endOf(figure) - 1) + 1 }],
  );
  const scales = spanIndex(scaleWords);
  const endInSource = (offset: number): number => sourceOf(offset - 1) + 1;
  const readingOf = (figure: Figure): NumberReading => ({
    value: valueOf(figure),
    unit: figure.unit,
    bareValue: figure.bareValue,
    start: sourceOf(figure.start),
    end: endInSource(figure.shownEnd ?? endOf(figure)),
    ...(figure.opensRange === true ? { opensRange: true } : {}),
  });
  return {
    scaleWords,
    spelled: spelledOpenings(input),
    quantity: (span, found) => {
      const start = at(span.start);
      const figure = figures.get(start) ?? (text.charAt(start - 1) === "." ? figures.get(start - 1) : undefined);
      if (figure !== undefined) return readingOf(figure);
      if (coversOffset(scales, span.start)) return undefined;
      return { value: String(found.value), unit: found.unit, bareValue: String(found.value), start: span.start, end: span.end };
    },
    bare: (start, written) => {
      const figure = figures.get(at(start));
      if (figure?.digits === written) return readingOf(figure);
      if (figure === undefined && coversOffset(scales, start)) return undefined;
      return { value: exactly(written), bareValue: exactly(written), start, end: start + written.length };
    },
  };
};
