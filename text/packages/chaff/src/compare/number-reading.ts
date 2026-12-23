import type { Lexicon, Span, StructurePatterns } from "../plugin.ts";
import type { ReadingText } from "./reading-text.ts";

/** A quantity as the language package read it: its value and unit. */
export type Quantity = { readonly value: number; readonly unit: string };

/** The number as compare keys it. written is its digits and its word of magnitude (3 million). */
export type NumberReading = { readonly value: string; readonly written: string; readonly unit?: string; readonly opensRange?: boolean };

export type NumberReader = {
  /** A quantity the structure reader found, with the magnitude it left outside (3 of $3 million). start is an offset of the source. */
  readonly quantity: (start: number, read: Quantity) => NumberReading;
  /** A number it did not take. */
  readonly bare: (start: number, written: string) => NumberReading;
  /** Where the words and letters of magnitude stand in the source: the M of $2M is part of a number, not a name. */
  readonly scaleWords: () => readonly Span[];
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

type Scale = { readonly weight: number; readonly length: number };
/** A number in the reading text: its digits, where they end, and its magnitude. */
type Figure = { readonly start: number; readonly end: number; readonly digits: string; readonly scale: Scale | undefined };

const MARKS = ["〜", "～", "~", "-", "‐", "－", "–", "—"];
const GAP = "[ \\t\\u3000]?";
const LATIN_LETTER = /[A-Za-z]/u;
const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/gu;
const FIGURE = /[0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?/uy;
const ANY_FIGURE = new RegExp(FIGURE.source, "gu");
/** 百万, the longest run of number characters a language's own reader is asked for after the digits. */
const LONGEST_PLACE = 2;
/** 1.1 million is 1100000, not 1100000.0000000002. */
const SIGNIFICANT_DIGITS = 15;

/** The digits as one number: １，２００ and 1,200 are 1200. */
export const numberOf = (written: string): number => Number(written.normalize("NFKC").replace(/,/gu, ""));

const times = (value: number, weight: number): number => (weight === 1 ? value : Number((value * weight).toPrecision(SIGNIFICANT_DIGITS)));

const alternatives = (words: readonly string[]): string =>
  words
    .toSorted((left, right) => right.length - left.length)
    .map((word) => {
      const pattern = word.replace(REGEXP_SPECIAL, "\\$&");
      return LATIN_LETTER.test(word) ? `(?<![A-Za-z])${pattern}(?![A-Za-z])` : pattern;
    })
    .join("|");

const matchAt = (pattern: RegExp, text: string, at: number): RegExpExecArray | null => {
  pattern.lastIndex = at;
  return pattern.exec(text);
};

type Scales = (text: string, end: number, digits: string) => Scale | undefined;

const weightOf = (entries: Lexicon, word: string): number => entries.find((entry) => entry.pattern.toLowerCase() === word.toLowerCase())?.weight ?? 1;

/** The magnitude right after the digits: a word of the lexicon (3 million, a 3-million deal), or what the language's own number reader reads (2百万). */
const scalesOf = (magnitudes: Lexicon, structure: StructurePatterns | undefined): Scales => {
  const word = magnitudes.length === 0 ? undefined : new RegExp(`[ \\t\\u3000-]?(${alternatives(magnitudes.map((entry) => entry.pattern))})`, "iuy");
  const placed = (text: string, end: number, digits: string): Scale | undefined => {
    const gap = matchAt(new RegExp(GAP, "uy"), text, end)?.[0].length ?? 0;
    const lengths = Array.from({ length: LONGEST_PLACE }, (_, index) => LONGEST_PLACE - index);
    return lengths.flatMap((length): Scale[] => {
      const place = text.slice(end + gap, end + gap + length);
      const value = /^\p{Lo}+$/u.test(place) ? structure?.number?.(`${digits}${place}`) : undefined;
      const plain = numberOf(digits);
      return value === undefined || plain === 0 || value <= plain ? [] : [{ weight: Math.round(value / plain), length: gap + place.length }];
    })[0];
  };
  return (text, end, digits) => {
    const own = placed(text, end, digits);
    const found = own === undefined && word !== undefined ? matchAt(word, text, end) : null;
    return found === null ? own : { weight: weightOf(magnitudes, found[1] ?? ""), length: found[0].length };
  };
};

/** The letter of $2M: only where the unit stands before the number, since the m of 5m is a unit itself. */
const letterScale = (letters: Lexicon, text: string, end: number, unit: string): Scale | undefined => {
  if (text.startsWith(unit, end)) return undefined;
  const run = /[A-Za-z]{1,3}(?![A-Za-z0-9])/uy;
  const letter = letters.find((entry) => entry.pattern === matchAt(run, text, end)?.[0]);
  return letter?.weight === undefined ? undefined : { weight: letter.weight, length: letter.pattern.length };
};

/**
 * 2〜3万円 writes 万 once for both ends, 800〜1万円 for its end only: the start shares it unless that would put it past
 * the end.
 */
const shared = (start: number, weight: number, end: number): number => (times(start, weight) <= end ? times(start, weight) : start);

/** The space after a number and the first character of its unit. */
const UNIT_OPENING = 2;

/** Whether the marks of bold or a line break stood between the number at an offset and its unit. */
const isRespelled = (input: NumberInput, start: number): boolean => {
  const { text, sourceOf } = input.reading;
  const seen = text.slice(start, start + (matchAt(FIGURE, text, start)?.[0].length ?? 1) + UNIT_OPENING);
  return input.source.slice(sourceOf(start), sourceOf(start) + seen.length) !== seen;
};

/**
 * The quantities the structure reader could not see: the unit of **3** minutes is found only once the marks of bold are
 * gone. Where nothing was in the way, it saw the number and took it for none (the 3 that numbers a paragraph).
 */
const reread = (input: NumberInput): ReadonlyMap<number, Quantity> => {
  const { text, sourceOf } = input.reading;
  const isHidden = (start: number): boolean => !input.isTaken(sourceOf(start)) && isRespelled(input, start);
  return new Map(
    [...text.matchAll(/[^\n]+/gu)].flatMap((line): [number, Quantity][] => {
      if (![...line[0].matchAll(ANY_FIGURE)].some((figure) => isHidden(line.index + figure.index))) return [];
      return (input.structure?.quantities(line[0]) ?? []).flatMap((found): [number, Quantity][] => {
        const unit = String(found.attrs["unit"] ?? "").normalize("NFKC");
        const start = line.index + found.start;
        return unit === "" || !isHidden(start) ? [] : [[sourceOf(start), { value: Number(found.attrs["value"]), unit }]];
      });
    }),
  );
};

type FigureReader = (start: number, unit?: string) => Figure | undefined;

const figureReader = (input: NumberInput): FigureReader => {
  const { text } = input.reading;
  const scales = scalesOf(input.words.magnitudes, input.structure);
  return (start, unit) => {
    const digits = matchAt(FIGURE, text, start)?.[0];
    if (digits === undefined) return undefined;
    const end = start + digits.length;
    const letter = unit === undefined ? undefined : letterScale(input.words.letters, text, end, unit);
    return { start, end, digits, scale: letter ?? scales(text, end, digits) };
  };
};

const valueOf = (figure: Figure): number => times(numberOf(figure.digits), figure.scale?.weight ?? 1);
const endOf = (figure: Figure): number => figure.end + (figure.scale?.length ?? 0);

type Closing = Figure & { readonly quantity: Quantity | undefined };
type ClosingReader = (opening: Figure, unit: string | undefined) => Closing | undefined;

/** Reads the other end of the range a number opens. A digit glued to a letter is part of a name (A2 — 3 minutes). */
const closingReader = (input: NumberInput, quantities: ReadonlyMap<number, Quantity>, figureAt: FigureReader): ClosingReader => {
  const { text, sourceOf } = input.reading;
  const joiner = new RegExp(`${GAP}(?:${alternatives([...MARKS, ...input.words.joiners.map((entry) => entry.pattern)])})${GAP}`, "iuy");
  return (opening, unit) => {
    if (unit === undefined && LATIN_LETTER.test(text.charAt(opening.start - 1))) return undefined;
    const joined = matchAt(joiner, text, endOf(opening))?.[0];
    if (joined === undefined) return undefined;
    const next = endOf(opening) + joined.length;
    // $2–$3 million writes the unit before both ends.
    const start = next + (unit !== undefined && text.startsWith(unit, next) ? unit.length : 0);
    const quantity = quantities.get(sourceOf(start));
    const closing = figureAt(start, quantity?.unit ?? unit);
    return closing === undefined ? undefined : { ...closing, quantity };
  };
};

const readingOf = (figure: Figure, written: string, unit: string | undefined, closing: Closing | undefined): NumberReading => {
  const own = valueOf(figure);
  const value = String(figure.scale === undefined && closing?.scale !== undefined ? shared(own, closing.scale.weight, valueOf(closing)) : own);
  if (unit !== undefined) return { value, written, unit };
  return closing?.quantity === undefined ? { value, written } : { value, written, unit: closing.quantity.unit, opensRange: true };
};

/** Reads what a number counts, and how many: its unit, its magnitude, and what the other end of a range says of both. */
export const numberReader = (input: NumberInput): NumberReader => {
  const { text, at, sourceOf } = input.reading;
  const quantities = new Map([...reread(input), ...input.quantities]);
  const figureAt = figureReader(input);
  const closingOf = closingReader(input, quantities, figureAt);
  const read = (figure: Figure, unit: string | undefined): NumberReading =>
    readingOf(figure, text.slice(figure.start, endOf(figure)), unit, closingOf(figure, unit));

  return {
    scaleWords: () =>
      [...text.matchAll(ANY_FIGURE)].flatMap((match) => {
        const figure = figureAt(match.index, quantities.get(sourceOf(match.index))?.unit);
        return figure?.scale === undefined ? [] : [{ start: sourceOf(figure.end), end: sourceOf(figure.end + figure.scale.length - 1) + 1 }];
      }),
    quantity: (start, found) => {
      const figure = figureAt(at(start), found.unit);
      const asRead = { value: String(found.value), written: "", unit: found.unit };
      if (figure === undefined) return asRead;
      return numberOf(figure.digits) === found.value ? read(figure, found.unit) : { ...asRead, written: text.slice(figure.start, figure.end) };
    },
    bare: (start, written) => {
      const figure = figureAt(at(start), quantities.get(start)?.unit);
      // 49*728*4: marks of bold between digits would join three numbers into one.
      return figure?.digits === written ? read(figure, quantities.get(start)?.unit) : { value: String(numberOf(written)), written };
    },
  };
};
