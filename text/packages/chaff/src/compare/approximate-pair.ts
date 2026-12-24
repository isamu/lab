import { exactly } from "./exact-number.ts";
import { isLabelled } from "./number-label.ts";
import type { NumberInput } from "./number-reading.ts";
import { endOf, type Figure } from "./range-ends.ts";

/** How far behind a figure a line break tag is looked for, past the white space before it. */
const REACH_TAG = 24;

const TAG = /<br/iu;
const TAG_BEHIND = /^(?:[\s>]|&#?\w+;)*<br/iu;

/** 6万<br>人: what the figure counts, or its magnitude, was read over a line break tag. */
export const isOverBreak = ({ source, reading }: NumberInput, figure: Figure): boolean => {
  const end = reading.sourceOf(endOf(figure));
  return TAG.test(source.slice(reading.sourceOf(figure.start), end)) || TAG_BEHIND.test(source.slice(end, end + REACH_TAG));
};

/** Whether a tag parts a figure from its own unit, not from that of the other end of a range. */
export const isCutOff = (input: NumberInput, figure: Figure, isKnownUnit: boolean): boolean =>
  (figure.unit !== undefined || isKnownUnit) && figure.isUnitBefore !== true && figure.unitAt === undefined && isOverBreak(input, figure);

/** The part of such a figure that stands before the tag: the 6万 of 6万<br>人, the 6 of 6<br>万人. */
export const beforeBreak = ({ source, reading }: NumberInput, figure: Figure): Figure => {
  const said = figure.isUnitBefore ? { unit: figure.unit, currency: figure.currency } : { unit: undefined, currency: undefined };
  if (!TAG.test(source.slice(reading.sourceOf(figure.start), reading.sourceOf(endOf(figure))))) return { ...figure, ...said };
  const { start, end, digits, isUnitBefore } = figure;
  return { start, end, digits, isUnitBefore, scale: undefined, bareValue: exactly(digits), ...said };
};

/** 2、3分 is two or three minutes; 2、5分 is a list, and the 2 of 1万2、3千円 the end of a longer number. */
export const isApproximate = (input: NumberInput, opening: Figure, closing: Figure): boolean => {
  const [first, second] = [exactly(opening.digits), exactly(closing.digits)];
  return (
    [first, second].every((digits) => digits.length === 1) &&
    Number(second) === Number(first) + 1 &&
    [opening.unit, opening.scale].every((part) => part === undefined) &&
    // 震度5、6万世帯: a unit only a word list knows is too little to say that two numbers are one pair.
    (closing.unit ?? closing.currency) !== undefined &&
    input.structure?.number?.(input.reading.text.charAt(opening.start - 1)) === undefined &&
    !isLabelled(input, opening.start)
  );
};
