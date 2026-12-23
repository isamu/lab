// phone-number-variant: one phone number written with two neighbouring digits swapped somewhere else in the document,
// after a label of the same kind (phone-numbers.ts), or with its digits grouped by other marks (phone-formats.ts).
import { labelledPhoneNumbers, phoneVariants } from "../phone-numbers.ts";
import { phoneFormats } from "../phone-formats.ts";
import { quoteAt } from "./structure-tree.ts";
import type { Detector, Finding } from "../plugin.ts";

type Written = { readonly offset: number; readonly written: string; readonly other: string };

export const phoneNumberVariant: Detector = (doc, options): Finding[] => {
  const labels = options.lexicon ?? [];
  if (labels.length === 0) return [];
  const links = (doc.lexicons["phone-label-link"] ?? []).map((entry) => entry.pattern);
  const text = doc.prose ?? doc.source;
  const numbers = labelledPhoneNumbers(text, labels, links);
  const findingOf = ({ offset, written, other }: Written): Finding => ({
    rule: "",
    severity: "info",
    line: 0,
    column: 0,
    quote: quoteAt(doc.source, offset),
    values: { written, other, offset },
  });
  const swapped = phoneVariants(numbers).map(({ number, other }) => findingOf({ offset: number.offset, written: number.written, other: other.written }));
  const formats = phoneFormats(text, numbers).map((format): Finding => ({ ...findingOf(format), variant: "format" }));
  return [...swapped, ...formats];
};
