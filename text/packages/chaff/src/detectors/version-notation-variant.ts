// version-notation-variant: one version written two ways in one document, 2.4.0 and v2.4.0, or 3.0.0 and 3.0
// (structure/version-notation.ts). Headings and table cells are read with the text; code is left out, since a tag in a
// command (git checkout v2.4.0) is the tag's own spelling.
import { quoteAt } from "./structure-tree.ts";
import { versionMentionsIn, versionNotationVariants } from "../structure/version-notation.ts";
import { proseAndTablesOf } from "../table-text.ts";
import { tableBodyCells } from "../facts/table-facts.ts";
import { proseWithCells } from "../table-cells.ts";
import type { Detector, Finding, ProseDocument, Span } from "../plugin.ts";

/** The text of each heading where it stands in the source; prose blanks headings out. */
const headingTexts = (doc: ProseDocument): (Span & { readonly text: string })[] =>
  (doc.markup?.headings ?? []).flatMap((heading) => {
    const start = doc.source.indexOf(heading.text, heading.start);
    return start < 0 || start + heading.text.length > heading.end ? [] : [{ start, end: start + heading.text.length, text: heading.text }];
  });

const readText = (doc: ProseDocument): string => {
  const cells = doc.tableCells?.() ?? tableBodyCells(proseAndTablesOf(doc));
  return proseWithCells(doc.prose ?? doc.source, [...cells, ...headingTexts(doc)]);
};

export const versionNotationVariant: Detector = (doc): Finding[] =>
  versionNotationVariants(versionMentionsIn(readText(doc))).map((variant) => ({
    rule: "version-notation-variant",
    severity: "info",
    line: 0,
    column: 0,
    quote: quoteAt(doc.source, variant.offset),
    values: { version: variant.written, usual: variant.usual, offset: variant.offset },
  }));
