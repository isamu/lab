// One phone number whose digits are grouped by other marks somewhere else in the document (045-123-4567 and 045 123-4567).
// Pure: reads the document's text and the numbers phone-numbers.ts read after a label.
import { withoutUrls, type PhoneNumber } from "./phone-numbers.ts";

type Writing = { readonly offset: number; readonly written: string; readonly format: string };
/** A writing of a number in the format the document uses less, and the usual writing. */
export type PhoneFormat = { readonly offset: number; readonly written: string; readonly other: string };

/** What may stand between two digits of one number: a space, a hyphen, a dot or a bracket, with a space on its inner side. */
const BETWEEN = String.raw`(?:[)）][ \u00A0-]?|[ \u00A0]?[(（]|[-‐−. \u00A0])?`;
/** Not the end of a longer number, nor the national part of one with a country or trunk code before it (+81 45-123-4567). */
const EDGE_BEFORE = String.raw`(?<![\d][-‐−., \u00A0(（]{0,2})(?<!\d)[(（]?`;
const EDGE_AFTER = String.raw`(?![\d]|[-‐−.,][\d])`;
const UNOPENED = /^[(（](?!.*[)）])/u;

/** The marks between the digits, alike where only their width or a space after a bracket differs. */
const formatOf = (written: string): string =>
  written.normalize("NFKC").replaceAll(/[‐−]/gu, "-").replaceAll(/\) /gu, ")").replaceAll(/ \(/gu, "(").replaceAll(/\d/gu, "0");

const writingsOf = (text: string, digits: string): Writing[] =>
  [...text.matchAll(new RegExp(EDGE_BEFORE + [...digits].join(BETWEEN) + EDGE_AFTER, "gu"))].flatMap((match) => {
    const written = match[0].replace(UNOPENED, "");
    // Digits run together are how a link or a form field holds the number, not a way of writing it out.
    return written === digits ? [] : [{ offset: match.index + match[0].length - written.length, written, format: formatOf(written) }];
  });

/** The format most writings use; the one first written when two are used as often. */
const usualOf = (writings: readonly Writing[]): Writing | undefined => {
  const timesOf = (writing: Writing): number => writings.filter((other) => other.format === writing.format).length;
  return writings.toSorted((a, b) => timesOf(b) - timesOf(a) || a.offset - b.offset)[0];
};

/** Every writing of a labelled number, with a label or not, in another format than the usual one for that number. */
export const phoneFormats = (source: string, labelled: readonly PhoneNumber[]): PhoneFormat[] => {
  const text = withoutUrls(source);
  return [...new Set(labelled.map((number) => number.digits))]
    .flatMap((digits) => {
      const writings = writingsOf(text, digits);
      const usual = usualOf(writings);
      return usual === undefined
        ? []
        : writings.filter((writing) => writing.format !== usual.format).map(({ offset, written }) => ({ offset, written, other: usual.written }));
    })
    .toSorted((a, b) => a.offset - b.offset);
};
