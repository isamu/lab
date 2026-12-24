import type { NumberInput } from "./number-reading.ts";
import { joinedAfter, type Figure } from "./range-ends.ts";
import { leadOf, sharedFigures } from "./shared-lead.ts";

/** Whether two figures made one pair, and were set anew. before: the figure that ends where the opening starts. */
type JoinShared = (figures: Map<number, Figure>, opening: Figure, before: Figure | undefined) => boolean;

/** The figure that ends where another starts. 1万 and 2、3千円 may stand on two lines of the source, or a space apart. */
export const figureBefore = (text: string, byEnd: ReadonlyMap<number, Figure>, start: number): Figure | undefined =>
  byEnd.get(start) ?? (/[ \t\u3000]/u.test(text.charAt(start - 1)) ? byEnd.get(start - 1) : undefined);

/** 1万2、3千円: the end of a pair shares what stands before the last digit of its opening. The 3 of 1万2、3人 may be the next in a list. */
export const sharedJoiner = (input: NumberInput, approximate: RegExp | undefined): JoinShared => {
  const { text } = input.reading;
  const number = input.structure?.number;
  if (number === undefined || approximate === undefined) return () => false;
  return (figures, opening, before) => {
    const lead = leadOf(text, opening, before);
    const joined = lead === undefined ? undefined : joinedAfter(text, approximate, opening);
    const closing = joined === undefined ? undefined : figures.get(joined.start);
    if (lead === undefined || closing === undefined || closing.scale === undefined) return false;
    const pair = sharedFigures(text, lead, { opening, closing }, number);
    if (pair === undefined) return false;
    figures.delete(opening.start);
    figures.set(lead.head.start, pair.opening).set(closing.start, pair.closing);
    return true;
  };
};
