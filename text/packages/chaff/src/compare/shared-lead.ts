import type { Lexicon } from "../plugin.ts";
import { endOf, valueOf, type Figure } from "./range-ends.ts";

// 1万2、3千円 and 十二、三人: two numbers in a row that share what stands before their last digits.

export type SharedLead = {
  /** The 1万 of 1万2、3千円, the 十 of 十二、三人. */
  readonly lead: string;
  /** The 2 of 2、3千円. */
  readonly last: string;
  /** The end of the pair with its magnitude: 3千. */
  readonly closing: string;
};

type NumberOf = (text: string) => number | undefined;

const LAST_DIGIT = 9;
const MYRIAD = 10_000;
const plain = (text: string): string => text.normalize("NFKC");
/** A line may wrap inside a number. */
const unspaced = (text: string): string => text.replace(/\s/gu, "");

const TEN = 10;
/** 三, 三千 and 3万, not 30, 3.5 or 三十五: one digit, and only magnitudes behind it. */
const hasOneDigit = (closing: string, number: NumberOf): boolean =>
  Array.from(closing.slice(1)).every((character) => !/[0-9０-９.,．，]/u.test(character) && (number(plain(character)) ?? TEN) >= TEN);

/** 百二、三十 goes down from 百 to 十. 十二、三十 does not go down from 十, so its 三十 is a number of its own. */
const goesDown = (lead: string, magnitude: string, number: NumberOf): boolean => {
  const [last, next] = [number(plain(lead.slice(-1))) ?? 0, number(plain(magnitude.slice(0, 1)))];
  return next === undefined || last <= LAST_DIGIT || next < last || (next >= MYRIAD && last < MYRIAD);
};

/** What both numbers are in full, or undefined where the parts make no two numbers in a row. */
export const sharedValues = ({ lead, last, closing }: SharedLead, number: NumberOf): { readonly opening: number; readonly closing: number } | undefined => {
  const [first, second] = [number(plain(last)), number(plain(closing.slice(0, 1)))];
  if (!hasOneDigit(closing, number) || !goesDown(lead, closing.slice(1), number)) return undefined;
  if (first === undefined || first < 1 || second !== first + 1 || second > LAST_DIGIT) return undefined;
  const [from, to] = [number(plain(`${lead}${last}${closing.slice(1)}`)), number(plain(`${lead}${closing}`))];
  const alone = number(plain(closing));
  return from === undefined || to === undefined || alone === undefined || from >= to || to <= alone ? undefined : { opening: from, closing: to };
};

const ONE_DIGIT = /^[1-8１-８]$/u;

/** head: the figure the whole number starts with. */
type Lead = { readonly head: Figure; readonly lead: string; readonly last: string };

/**
 * What the opening figure shares with the end of the pair: the 1万 of 1万2、3千円. In digits alone 12、3人 is as often 12 and 3.
 * before: the figure that ends where the opening starts.
 */
export const leadOf = (text: string, opening: Figure, before: Figure | undefined): Lead | undefined => {
  if (opening.unit !== undefined || opening.scale !== undefined || opening.runEnd !== undefined) return undefined;
  const isLead = before !== undefined && before.unit === undefined && endOf(before) > before.end;
  return isLead && ONE_DIGIT.test(opening.digits) ? { head: before, lead: unspaced(text.slice(before.start, opening.start)), last: opening.digits } : undefined;
};

/** Whether a unit names a place on the calendar or the clock: 12、3月 is December to March, not months 12 and 13. */
export const isCalendarUnit = (units: Lexicon, unit: string | undefined): boolean => units.some((entry) => entry.pattern === unit);

export type FigurePair = { readonly opening: Figure; readonly closing: Figure };

/** The two figures of 1万2、3千円, each with its whole value and the unit at the end. */
export const sharedFigures = (text: string, lead: Lead, pair: FigurePair, number: NumberOf): FigurePair | undefined => {
  const { opening, closing } = pair;
  const written = unspaced(text.slice(closing.start, endOf(closing)));
  const values = closing.runEnd === undefined ? sharedValues({ ...lead, closing: written }, number) : undefined;
  if (values === undefined || String(number(plain(written))) !== valueOf(closing)) return undefined;
  const [from, to] = [String(values.opening), String(values.closing)];
  return {
    opening: {
      ...lead.head,
      scale: undefined,
      ownValue: from,
      bareValue: from,
      runEnd: opening.end,
      unit: closing.unit,
      currency: closing.currency,
      isPutTogether: true,
      unitAt: endOf(closing),
    },
    closing: { ...closing, ownValue: to, bareValue: to, isPutTogether: true },
  };
};
