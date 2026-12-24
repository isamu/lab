import type { StructurePatterns } from "../plugin.ts";
import { matchAt } from "./number-pattern.ts";

/** Digits and words of magnitude that make one number: 2万5千, 3億1143万, 1億2000 万. It ends in the text at end. */
export type NumberRun = {
  readonly value: number;
  readonly end: number;
  /** What its first part counts with: the 10,000 of 3万5千. */
  readonly leadWeight: number;
};

export type RunInput = {
  readonly text: string;
  readonly structure: StructurePatterns | undefined;
  /** Whether what would be a word of magnitude starts a longer word (千葉). */
  readonly opensWord: (start: number, end: number) => boolean;
  /** The 、 of 2、3分. 1万2、3千円 is twelve or thirteen thousand, so its 2 ends no number. */
  readonly nextFigure: RegExp | undefined;
  /** Whether the digits behind the gap at gapAt, which end at end, go on the number: 2万 5000円, but not 2万 5月. */
  readonly goesOn: (gapAt: number, end: number) => boolean;
};

/** The digits of one part of a run. A line may wrap before them, and before the letters. */
const DIGITS = /([ \t\u3000]?)([0-9０-９]{1,3}(?:[,，][0-9０-９]{3}){1,5}|[0-9０-９]{1,16})/uy;
/** More digits than a number has: the run is none. */
const MORE_DIGITS = /[0-9０-９]|[,，][0-9０-９]{3}/uy;
/** The letters after them, which may be a magnitude, a unit or both. */
const LETTERS = /([ \t\u3000]?)(\p{Lo}{1,2})/uy;
/** 兆, 億, 万 and the rest, each with 千, 百, 十 and the rest. */
const MOST_PARTS = 16;
const DECIMAL = /[.．][0-9０-９]/uy;

type Read = { readonly digits: string; readonly gap: string; readonly letters: string; readonly lettersAt: number; readonly isApart: boolean };

const partAt = (text: string, at: number): Read | undefined => {
  const found = matchAt(DIGITS, text, at);
  if (found === null) return undefined;
  const [whole, before = "", digits = ""] = found;
  if (matchAt(MORE_DIGITS, text, at + whole.length) !== null) return undefined;
  const [, gap = "", letters = ""] = matchAt(LETTERS, text, at + whole.length) ?? [];
  return { digits, gap, letters, lettersAt: at + whole.length + gap.length, isApart: before !== "" };
};

/** The longest run that starts at a number and that the language reads as one, or undefined for a number of one part. */
export const numberRunAt = (input: RunInput, start: number): NumberRun | undefined => {
  const { text, structure, opensWord, nextFigure, goesOn } = input;
  const number = structure?.number;
  if (number === undefined) return undefined;
  const isEnd = (at: number): boolean => matchAt(DECIMAL, text, at) === null;
  const isListed = (at: number): boolean => nextFigure !== undefined && matchAt(nextFigure, text, at) !== null;
  const readFrom = (at: number, before: string, parts: number): Omit<NumberRun, "leadWeight"> | undefined => {
    const part = parts < MOST_PARTS ? partAt(text, at) : undefined;
    if (part === undefined) return undefined;
    const next = part.lettersAt + part.letters.length;
    const isLetters = part.letters !== "" && !opensWord(part.lettersAt, next);
    const longer = isLetters ? readFrom(next, `${before}${part.digits}${part.letters}`, parts + 1) : undefined;
    if (longer !== undefined || parts === 0) return longer;
    const endings = [part.letters, part.letters.slice(0, 1), ""].map((letters) => ({ letters, end: part.lettersAt + letters.length }));
    const ending = endings.find(({ letters, end }) => {
      const digitsEnd = part.lettersAt - part.gap.length;
      const isPart = letters === "" ? !isListed(digitsEnd) && (!part.isApart || goesOn(at, digitsEnd)) : !opensWord(part.lettersAt, end);
      return isPart && number(`${before}${part.digits}${letters}`) !== undefined;
    });
    if (ending === undefined) return undefined;
    const end = ending.letters === "" ? part.lettersAt - part.gap.length : ending.end;
    const value = number(`${before}${part.digits}${ending.letters}`);
    return value === undefined || !Number.isSafeInteger(value) || !isEnd(end) ? undefined : { value, end };
  };
  const run = readFrom(start, "", 0);
  const lead = run === undefined ? undefined : partAt(text, start);
  if (run === undefined || lead === undefined) return undefined;
  return { ...run, leadWeight: (number(`${lead.digits}${lead.letters}`) ?? 0) / (number(lead.digits) ?? 1) };
};
