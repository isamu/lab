import type { Lexicon } from "../plugin.ts";
import { exactly, isAtMost } from "./exact-number.ts";
import { GAP, isNounAfter, LATIN_LETTER, matchAt, wordsPattern } from "./number-pattern.ts";
import type { Scale, ScaleReader } from "./number-scale.ts";

// The two ends of a range, each of which may write what the other leaves out: 2〜3万円, $2 to 3 million.

/** A number in the reading text, as far as what stands around it has been read. */
export type Figure = {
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
  /** The magnitude of its first part, which the opening of a range may leave out: 2〜3万5千円. */
  readonly leadPower?: number | undefined;
  /** Where its unit ends, for the report. */
  readonly shownEnd?: number;
  readonly currency?: string | undefined;
  /** Its value or its unit comes from more than one place. */
  readonly isPutTogether?: boolean;
  /** What it counts is not said: the 5 of 5、6万<br>人. */
  readonly isUnsureUnit?: boolean;
  /** Where a word that may be its unit would start, for the opening of a range: behind the end. */
  readonly unitAt?: number;
};

export const MARKS = ["〜", "～", "~", "-", "‐", "\u2011", "－", "–", "—"];
/** The currency again before the end of a range, in whatever spelling: US$2–US$3 million, ￥2〜￥3万. */
const CURRENCY_AGAIN = /[A-Z]{0,3}\p{Sc}[ \t\u3000]?/uy;
/** $3 to $2 million falls from 3 million; $800–1 million starts at 800: ten times the end's digits is the limit. */
const SAME_SCALE_POWER = 1;

const REACH_FRAME = 20;
const FRAME_GAP = " … ";

export const endOf = (figure: Figure): number => figure.runEnd ?? figure.end + (figure.scale?.length ?? 0);
export const valueOf = (figure: Figure): string => figure.ownValue ?? exactly(figure.digits, figure.scale?.power);

/** The text right before a number and its currency ends with the word that opens a frame: between $2 and $3. */
export const frameJoiner = (text: string, frames: Lexicon, opening: Figure): RegExp | undefined => {
  const before = text.slice(Math.max(0, opening.start - REACH_FRAME), opening.start);
  const joints = frames
    .map((entry) => entry.pattern.split(FRAME_GAP))
    .filter(([lead]) => lead !== undefined && new RegExp(`(?:${wordsPattern([lead])})[ \\t]+(?:[A-Z]{0,3}\\p{Sc}?[ \\t]?)$`, "iu").test(before))
    .flatMap(([, joint]) => joint ?? []);
  return joints.length === 0 ? undefined : new RegExp(`${GAP}(?:${wordsPattern(joints)})${GAP}`, "iuy");
};

export type Joined = { readonly start: number; readonly isTight: boolean };

/** Where the other end of the range a number opens would start. A digit glued to a letter is part of a name (A2 — 3 minutes). */
export const joinedAfter = (text: string, joiner: RegExp, opening: Figure): Joined | undefined => {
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
export const closingOf = ({ text, scales, continuations }: RangeText, opening: Figure, closing: Figure, isTight: boolean): Figure => {
  if (!opening.isUnitBefore || closing.unit !== undefined) return closing;
  const scale = closing.scale ?? scales.at(text, closing.end, closing.digits, opening.unit);
  const isOther = !isTight && (scale === undefined || isNounAfter(continuations, text, closing.end + scale.length));
  return isOther ? closing : { ...closing, scale, unit: opening.unit, currency: opening.currency, isUnitBefore: true };
};

/** One name for each currency, so that $ and dollars are the same; any other unit is itself. */
export type CurrencyOf = (figure: Figure) => string | undefined;

/** 2〜3万円 writes 万 once for both ends, 800〜1万円 for its end only. */
const sharedPower = (opening: Figure, closing: Figure, currencyOf: CurrencyOf): number | undefined => {
  const power = closing.scale?.power ?? closing.leadPower;
  const isAlone = opening.scale === undefined && opening.runEnd === undefined;
  if (power === undefined || !isAlone || !(opening.unit === undefined || currencyOf(opening) === currencyOf(closing))) return undefined;
  const isShared = isAtMost(exactly(opening.digits, power), valueOf(closing)) || isAtMost(exactly(opening.digits), exactly(closing.digits, SAME_SCALE_POWER));
  return isShared ? power : undefined;
};

export const openingOf = (opening: Figure, closing: Figure, currencyOf: CurrencyOf): Figure => {
  const power = sharedPower(opening, closing, currencyOf);
  const scale = power === undefined ? opening.scale : { power, length: 0 };
  if (opening.unit !== undefined) return { ...opening, scale };
  return { ...opening, scale, unit: closing.unit, currency: closing.currency, isPutTogether: true, unitAt: endOf(closing) };
};
