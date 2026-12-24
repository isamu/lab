import { isItemName } from "./number-label.ts";
import type { NumberInput } from "./number-reading.ts";
import { endOf, joinedAfter, type Figure } from "./range-ends.ts";
import { leadOf, sharedFigures } from "./shared-lead.ts";

/** Whether two figures made one pair, and were set anew. before: the figure that ends where the opening starts. */
type JoinShared = (figures: Map<number, Figure>, opening: Figure, before: Figure | undefined) => boolean;

/** Whether a magnitude or what it counts says that a figure is an amount: 3千, 3分, 3ドル, 3GB. The 3 of 12、3 may be the next in a list. */
const isCounted = (input: NumberInput, figure: Figure): boolean =>
  figure.scale !== undefined || (figure.unit ?? figure.currency ?? input.countedUnitAt(input.reading.text, endOf(figure))?.name) !== undefined;

/** 1万2、3千円: the end of a pair shares what stands before the last digit of its opening. */
export const sharedJoiner = (input: NumberInput, approximate: RegExp | undefined): JoinShared => {
  const { text } = input.reading;
  const number = input.structure?.number;
  if (number === undefined || approximate === undefined) return () => false;
  return (figures, opening, before) => {
    const lead = leadOf(text, opening, before);
    const joined = lead === undefined ? undefined : joinedAfter(text, approximate, opening);
    const closing = joined === undefined ? undefined : figures.get(joined.start);
    if (lead === undefined || closing === undefined || !isCounted(input, closing)) return false;
    if (isItemName(input, lead.head.start)) return false;
    const pair = sharedFigures(text, lead, { opening, closing }, number);
    if (pair === undefined) return false;
    figures.delete(opening.start);
    figures.set(lead.head.start, pair.opening).set(closing.start, pair.closing);
    return true;
  };
};
