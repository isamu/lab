import { isLabelled } from "./number-label.ts";
import type { NumberInput } from "./number-reading.ts";
import { endOf, joinedAfter, type Figure } from "./range-ends.ts";
import { isCalendarUnit, leadOf, sharedFigures } from "./shared-lead.ts";

const INDENT = 8;

/** 12、 at the start of a line of the source may be item 12, also where that line goes on a paragraph. */
export const opensLine = (input: NumberInput, start: number): boolean => {
  const at = input.reading.sourceOf(start);
  return /\n[ \t\u3000>]*$/u.test(`${at <= INDENT ? "\n" : ""}${input.source.slice(Math.max(0, at - INDENT), at)}`);
};

/** Whether two figures made one pair, and were set anew. before: the figure that ends where the opening starts. */
type JoinShared = (figures: Map<number, Figure>, opening: Figure, before: Figure | undefined) => boolean;

/** Whether something says what a figure counts: 3分, 3ドル, 3GB. */
export const isCounted = (input: NumberInput, figure: Figure): boolean =>
  (figure.unit ?? figure.currency ?? input.countedUnitAt(input.reading.text, endOf(figure))?.name) !== undefined;

/** 1万2、3千円 and 12、3人: the end of a pair shares what stands before the last digit of its opening. */
export const sharedJoiner = (input: NumberInput, approximate: RegExp | undefined): JoinShared => {
  const { text } = input.reading;
  const number = input.structure?.number;
  if (number === undefined || approximate === undefined) return () => false;
  return (figures, opening, before) => {
    const lead = leadOf(text, opening, before);
    const joined = lead === undefined ? undefined : joinedAfter(text, approximate, opening);
    const closing = joined === undefined ? undefined : figures.get(joined.start);
    if (lead === undefined || closing === undefined || !isCounted(input, closing)) return false;
    if (isLabelled(input, lead.head.start) || opensLine(input, lead.head.start) || isCalendarUnit(input.words.positionUnits, closing.unit)) return false;
    const pair = sharedFigures(text, lead, { opening, closing }, number);
    if (pair === undefined) return false;
    figures.delete(opening.start);
    figures.set(lead.head.start, pair.opening).set(closing.start, pair.closing);
    return true;
  };
};
