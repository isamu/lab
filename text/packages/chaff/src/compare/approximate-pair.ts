import { exactly } from "./exact-number.ts";
import { isLabelled } from "./number-label.ts";
import type { NumberInput } from "./number-reading.ts";
import { endOf, type Figure } from "./range-ends.ts";

/** How far behind a figure a line break tag is looked for, past the white space before it. */
const REACH_TAG = 24;

/** 6万<br>人: what the figure counts, or its magnitude, was read over a line break tag. */
const isOverBreak = ({ source, reading }: NumberInput, figure: Figure): boolean => {
  const end = reading.sourceOf(endOf(figure));
  return /<br/iu.test(source.slice(reading.sourceOf(figure.start), end)) || /^\s*<br/iu.test(source.slice(end, end + REACH_TAG));
};

/** 2、3分 is two or three minutes; 2、5分 is a list, and the 2 of 1万2、3千円 the end of a longer number. */
export const isApproximate = (input: NumberInput, opening: Figure, closing: Figure): boolean => {
  const [first, second] = [exactly(opening.digits), exactly(closing.digits)];
  return (
    [first, second].every((digits) => digits.length === 1) &&
    Number(second) === Number(first) + 1 &&
    [opening.unit, opening.scale].every((part) => part === undefined) &&
    // 震度5、6万世帯: a unit only a word list knows, or one behind a tag, is too little to say that two numbers are one pair.
    (closing.unit ?? closing.currency) !== undefined &&
    !isOverBreak(input, closing) &&
    input.structure?.number?.(input.reading.text.charAt(opening.start - 1)) === undefined &&
    !isLabelled(input, opening.start)
  );
};
