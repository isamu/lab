// A guideline that sets a law's own text under a line holding only its address (法第2条（第2項）) before explaining it. A definition in
// that text is the law's, not one of the document's own. Pure.
import type { StructureNode } from "../plugin.ts";

/** A list item, or a line continued under one. */
const LIST_LINE = /^(?:[ \t\u3000]*[-*+][ \t]|[ \t]{2,}\S)/u;
const NAME_ONLY = /^\p{Script=Han}{1,12}$/u;
const GLOSS = /[（(][^（）()]*[）)]$/u;

type Line = { readonly start: number; readonly text: string };

const lineAt = (source: string, offset: number): Line => {
  const start = source.lastIndexOf("\n", offset - 1) + 1;
  const end = source.indexOf("\n", offset);
  return { start, text: source.slice(start, end === -1 ? source.length : end) };
};

/** The nearest line above that holds text, passing over the rest of the list the line is in. */
const leadOf = (source: string, offset: number): Line | undefined => {
  const own = lineAt(source, offset);
  const inList = LIST_LINE.test(own.text);
  for (let line = own; line.start > 0;) {
    line = lineAt(source, line.start - 1);
    if (line.text.trim() !== "" && !(inList && LIST_LINE.test(line.text))) return line;
  }
  return undefined;
};

/**
 * Whether an offset is in a law's text set out under its address. The address line is the law's name in kanji and one article, with
 * nothing else but a bracketed paragraph number. 本規則第3条 (selfPrefixes) is this document's own.
 */
export const quotedProvisionReader = (references: readonly StructureNode[], source: string, selfPrefixes: readonly string[]): ((offset: number) => boolean) => {
  // The first reference on a line is the address; a paragraph after it (法第16条（第7項）) is part of the same line.
  const labels = new Map(references.toReversed().map((node) => [lineAt(source, node.span.start).start, node] as const));
  return (offset) => {
    const lead = leadOf(source, offset);
    const reference = lead === undefined ? undefined : labels.get(lead.start);
    if (lead === undefined || reference === undefined) return false;
    const name = lead.text.slice(0, reference.span.start - lead.start).trim();
    const rest = lead.text
      .slice(reference.span.end - lead.start)
      .trim()
      .replace(GLOSS, "");
    return rest === "" && NAME_ONLY.test(name) && !selfPrefixes.some((prefix) => name.startsWith(prefix));
  };
};
