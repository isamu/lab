import type { Lexicon, Span, StructurePatterns } from "../plugin.ts";
import { abbreviationReader } from "./counted-unit.ts";
import { currencyReader, goesOnReader, nextFigureOf } from "./number-currency.ts";
import { exactly, powerBetween } from "./exact-number.ts";
import { digitOffset, GAP, matchAt, NUMBER, wordsPattern } from "./number-pattern.ts";
import { numberRunAt, type NumberRun, type RunInput } from "./number-run.ts";
import { closingOf, endOf, frameJoiner, joinedAfter, MARKS, openingOf, valueOf, type CurrencyOf, type Figure, type Joined } from "./range-ends.ts";
import { isApproximate, isOverBreak } from "./approximate-pair.ts";
import { endsInOrdinal } from "./number-label.ts";
import { sharedJoiner } from "./shared-pair.ts";
import { isOfNext, unsureUnitReader } from "./unsure-unit.ts";
import { spelledOpenings } from "./spelled-readings.ts";
import { scaleReader, type OpensWord, type ScaleReader, type ScaleWords } from "./number-scale.ts";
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
  readonly isPutTogether?: boolean;
  /** The word that stands where a unit would, when none was read. */
  readonly nextWord?: string;
  /** What that word counts, where a word list knows it. */
  readonly counted?: string;
  /** The word behind it may be no unit of it. */
  readonly isUnsureUnit?: boolean;
  /** The currency of its unit, or the one named after it where the unit was not read. */
  readonly currency?: string | undefined;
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
  /** 受付番号, with a colon behind it or not. */
  readonly numberNames: Lexicon;
  /** The 余 of 20余名, between a number and its unit. */
  readonly excessMarks: Lexicon;
  /** 月, 日 and 階: 十二、三階 is floors 12 and 3 more often than 12 or 13. */
  readonly positionUnits: Lexicon;
  /** 第: the number behind it is one in a row, not an amount. */
  readonly ordinalPrefixes: Lexicon;
  /** min, short for minutes: group is the unit. */
  readonly unitAbbreviations: Lexicon;
  /** second, which may be an ordinal. */
  readonly unitsOrWords: Lexicon;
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
  /** Whether the tagger split the text at an offset of the source: it does not see tables and quotes. */
  readonly isTagged: (start: number) => boolean;
  /** What the word at a place of the reading text counts, where a word list knows it (世帯, GB). */
  readonly countedUnitAt: (text: string, at: number) => { readonly name: string; readonly end: number } | undefined;
  /** HR for hr, MS for ms: capitals no word list has for the unit. */
  readonly isRespelledUnit: (word: string) => boolean;
  readonly words: NumberWords;
};

const LINE_OR_DIGIT = /[\n0-9０-９]/u;
/** How far before a number a currency, and after it a unit, is looked for. */
const REACH_BEFORE = 4;
const REACH_AFTER = 24;
/** Digits a structure reader may not read as they are written: ２．５, １，０００, .5. */
const ODD_FIGURE = /(?:^\.)|[．，]/u;
const FULL_WIDTH = /[０-９]/u;
/** min in "3 min", GB in 「3GBの」. */
const NEXT_LETTERS = /[ \t\u3000]?([A-Za-zＡ-Ｚａ-ｚ]+|\p{L}+)/uy;
const DIGIT = /[0-9０-９]/u;
const MYRIAD = 10_000;
/** The digits of an ordinal, and nothing else, before its 千. */
const LAST_DIGITS = new RegExp(`${GAP}[0-9０-９]+${GAP}$`, "u");
/** A unit no paragraph number has after it: minutes, $. 「２ 次に」 is a full-width number and a word. */
const PLAIN_UNIT = /^(?:[A-Za-z]|\p{Sc})/u;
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
  const from = textAfter + (input.words.excessMarks.find((entry) => text.startsWith(entry.pattern, textAfter))?.pattern.length ?? 0);
  const after = text.slice(from, from + REACH_AFTER).split("\n", 1)[0] ?? "";
  const opening = `${before}${exactly(digits)}`;
  const found = input.structure?.quantities(`${opening}${after}`).find((quantity) => quantity.start === before.length);
  const unit = String(found?.attrs["unit"] ?? "").normalize("NFKC");
  if (found === undefined || unit === "") return undefined;
  // Some readers end a quantity before its unit.
  const unitAt = after.indexOf(unit);
  // 「2万 5月」: the unit behind another number is that number's.
  if (unitAt !== -1 && DIGIT.test(after.slice(0, unitAt)) && !unitStandsBefore(text, start, unit)) return undefined;
  const length = Math.max(found.end - opening.length, unitAt === -1 ? 0 : unitAt + unit.length);
  return { value: Number(found.attrs["value"]), unit, end: from + length };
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

/** 2万5千円: one amount, whatever pieces of it the structure reader took. Undefined when a magnitude is left behind it (2億5千 万円). */
const runFigure = (input: NumberInput, digits: Digits, run: NumberRun): Figure | undefined => {
  const value = String(run.value);
  const found = askedAgain(input, { ...digits, digits: value }, run.end);
  if (found !== undefined && found.value > run.value) return undefined;
  const own = {
    ...digits,
    unit: found?.unit,
    bareValue: value,
    ownValue: value,
    runEnd: run.end,
    leadPower: powerBetween(run.leadWeight, 1),
    isPutTogether: true,
  };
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
  const asked = scale === undefined ? undefined : askedAgain(input, digits, digits.end + scale.length);
  const isUnitBefore = asked !== undefined && unitStandsBefore(text, start, asked.unit);
  const shown = asked === undefined || isUnitBefore ? {} : { shownEnd: asked.end };
  return { ...digits, scale, unit: asked?.unit, isUnitBefore, bareValue: exactly(written), isPutTogether: scale?.isLetter === true, ...shown };
};

type Readers = {
  readonly input: NumberInput;
  readonly scales: ScaleReader;
  readonly opensWord: OpensWord;
  readonly withCurrency: (figure: Figure) => Figure;
};

/** Every number of the text, by where it starts, each read alone. */
const singleFigures = ({ input, scales, opensWord, withCurrency }: Readers): Map<number, Figure> => {
  const { text, sourceOf } = input.reading;
  const isCounted = (match: RegExpExecArray): boolean => {
    const digit = sourceOf(match.index + digitOffset(match[0]));
    return input.quantities.has(digit) || !input.isTaken(digit);
  };
  // 49*728*4: marks of bold between digits would join three numbers into one.
  const found = [...text.matchAll(NUMBER)].filter((match) => isCounted(match) && isIntact(input, match.index, match.index + match[0].length));
  const figures = new Map<number, Figure>();
  const read = { to: 0 };
  const run: RunInput = { text, structure: input.structure, opensWord, nextFigure: nextFigureOf(input.words.approximateMarks), goesOn: goesOnReader(input) };
  found.forEach((match) => {
    if (match.index < read.to) return;
    const digits = { start: match.index, end: match.index + match[0].length, digits: match[0], scale: undefined };
    const joined = numberRunAt(run, match.index);
    const whole = joined === undefined ? undefined : runFigure(input, digits, joined);
    const figure = whole ?? figureOf(input, scales, match.index, match[0]);
    figures.set(match.index, withCurrency(figure));
    read.to = whole?.runEnd ?? read.to;
  });
  return figures;
};

/** isOpen: what the end says is not surely said of the opening. */
type Pair = { readonly opening: Figure; readonly joined: Joined; readonly end: Figure; readonly isOpen?: boolean };

/** The ends of a range are read together: each may write what the other leaves out. */
const figuresOf = (readers: Readers): ReadonlyMap<number, Figure> => {
  const { input, scales } = readers;
  const { text } = input.reading;
  const { joiners, rangeFrames, approximateMarks, continuations } = input.words;
  const joiner = new RegExp(`${GAP}(?:${wordsPattern([...MARKS, ...joiners.map((entry) => entry.pattern)])})${GAP}`, "iuy");
  const approximate = approximateMarks.length === 0 ? undefined : new RegExp(`(?:${wordsPattern(approximateMarks.map((entry) => entry.pattern))})${GAP}`, "uy");
  const currencyOf: CurrencyOf = (figure) => figure.currency ?? figure.unit;
  const figures = singleFigures(readers);
  const rangeFrom = (opening: Figure): Pair | undefined => {
    const framed = frameJoiner(text, rangeFrames, opening);
    const joined = joinedAfter(text, joiner, opening) ?? (framed === undefined ? undefined : joinedAfter(text, framed, opening));
    const end = joined === undefined ? undefined : figures.get(joined.start);
    return joined === undefined || end === undefined ? undefined : { opening, joined, end };
  };
  /** 2bn to 3bn dollars: the currency at the end says that the first bn is a magnitude too. */
  const letteredFrom = (opening: Figure): Pair | undefined => {
    const scale = opening.unit === undefined && opening.scale === undefined ? scales.letterAt(text, opening.end) : undefined;
    const pair = scale === undefined ? undefined : rangeFrom({ ...opening, scale });
    return pair?.end.currency === undefined ? undefined : pair;
  };
  const approximateFrom = (opening: Figure): Pair | undefined => {
    const joined = approximate === undefined ? undefined : joinedAfter(text, approximate, opening);
    const found = joined === undefined ? undefined : figures.get(joined.start);
    if (joined === undefined || found === undefined) return undefined;
    // 2，3分: a structure reader may take the mark for part of the digits, and then reads no unit.
    const end = found.unit === undefined ? { ...found, unit: askedAgain(input, found, endOf(found))?.unit } : found;
    if (!isApproximate(input, opening, end)) return undefined;
    // 震度5、6万<br>人: behind a tag the unit may be of the 6万 alone. Then the 5 says no more than its digit, and is not 5人 either.
    if (isOverBreak(input, end)) return end.scale === undefined ? undefined : { opening, joined, end, isOpen: true };
    return { opening, joined, end };
  };
  const joinShared = sharedJoiner(input, approximate);
  const byEnd = new Map([...figures.values()].map((figure) => [endOf(figure), figure]));
  [...figures.keys()].forEach((start) => {
    const single = figures.get(start);
    if (single !== undefined && joinShared(figures, single, byEnd.get(start))) return;
    const pair = single === undefined ? undefined : (rangeFrom(single) ?? letteredFrom(single) ?? approximateFrom(single));
    if (pair === undefined) return;
    if (pair.isOpen === true) {
      figures.set(start, { ...pair.opening, isPutTogether: true, isUnsureUnit: true });
      return;
    }
    const closing = closingOf({ text, scales, continuations }, pair.opening, pair.end, pair.joined.isTight);
    figures.set(pair.joined.start, closing).set(start, openingOf(pair.opening, closing, currencyOf));
  });
  return figures;
};

/** 第2千葉ビル: a number in a row takes no hundreds or thousands, whatever the tagger makes of the letters. */
const ordinalReader = (input: NumberInput): ((start: number, end: number) => boolean) => {
  const { text } = input.reading;
  return (start, end) => {
    const before = text.slice(Math.max(0, start - REACH_AFTER), start);
    const digits = LAST_DIGITS.exec(before);
    const isOrdinal = digits !== null && endsInOrdinal(before.slice(0, digits.index), input.words.ordinalPrefixes);
    return isOrdinal && (input.structure?.number?.(text.slice(start, end)) ?? 0) < MYRIAD;
  };
};

/**
 * The unit a word list knows behind a figure: also the ミリ秒 of which the structure reader took ミリ. end: where it ends, if
 * the reader took none and it is written right behind the figure.
 */
const unitBehind = (input: NumberInput, figure: Figure): { readonly name: string; readonly end: number | undefined } | undefined => {
  const end = endOf(figure);
  const at = figure.unitAt ?? end;
  const found = input.countedUnitAt(input.reading.text, at);
  if (found === undefined || isOfNext(input.reading.text, at)) return undefined;
  const { sourceOf } = input.reading;
  const isBehind = figure.unit === undefined && figure.unitAt === undefined && sourceOf(end) === sourceOf(end - 1) + 1;
  return { name: found.name, end: isBehind && isIntact(input, end, found.end) ? found.end : undefined };
};

/** Reads what each number counts, and how many: its unit, its magnitude, and what the other end of a range says of both. */
export const numberReader = (input: NumberInput): NumberReader => {
  const { text, at, sourceOf } = input.reading;
  // 2百名: the structure reader took 百名 for a quantity, so 百 is a number although 百名 is one word.
  const isCounted = (start: number): boolean => DIGIT.test(text.charAt(start - 1)) && input.quantities.has(sourceOf(start));
  const isOrdinal = ordinalReader(input);
  const opensWord = (start: number, end: number): boolean =>
    isOrdinal(start, end) || (!isCounted(start) && (input.wordEnds.get(sourceOf(start)) ?? 0) > sourceOf(end - 1) + 1);
  const figures = figuresOf({ input, scales: scaleReader(input.words, input.structure, opensWord), opensWord, withCurrency: currencyReader(input) });
  const scaleWords = [...figures.values()].flatMap((figure) =>
    endOf(figure) === figure.end ? [] : [{ start: sourceOf(figure.end), end: sourceOf(endOf(figure) - 1) + 1 }],
  );
  const scales = spanIndex(scaleWords);
  const endInSource = (offset: number): number => sourceOf(offset - 1) + 1;
  const abbreviated = abbreviationReader(input.words.unitAbbreviations);
  const unitWordAt = (offset: number): string => {
    const word = matchAt(NEXT_LETTERS, text, offset)?.[1] ?? "";
    return abbreviated(word) ?? word;
  };
  const isUnsureUnit = unsureUnitReader(input);
  const readingOf = (figure: Figure): NumberReading => {
    const counted = unitBehind(input, figure);
    return {
      value: valueOf(figure),
      unit: figure.unit,
      bareValue: figure.bareValue,
      start: sourceOf(figure.start),
      end: endInSource(counted?.end ?? figure.shownEnd ?? endOf(figure)),
      ...(counted === undefined ? {} : { counted: counted.name }),
      ...(figure.isUnsureUnit === true || isUnsureUnit(figure.unitAt ?? endOf(figure)) ? { isUnsureUnit: true } : {}),
      ...(figure.isPutTogether === true ? { isPutTogether: true } : {}),
      ...(figure.unit === undefined ? { nextWord: unitWordAt(figure.unitAt ?? endOf(figure)) } : {}),
      currency: figure.currency,
    };
  };
  const spelled = spelledOpenings(input);
  const closings = new Map(spelled.flatMap(({ closing }) => (closing === undefined ? [] : [closing])));
  return {
    scaleWords,
    spelled: spelled.map(({ opening }) => opening),
    quantity: (span, found) => {
      const start = at(span.start);
      const figure = figures.get(start) ?? (text.charAt(start - 1) === "." ? figures.get(start - 1) : undefined);
      if (figure !== undefined) return readingOf(figure);
      const closing = closings.get(span.start);
      if (closing !== undefined) return { ...closing, end: span.end };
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
