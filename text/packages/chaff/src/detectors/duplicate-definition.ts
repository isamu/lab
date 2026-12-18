import type { Detector, ProseDocument, StructureNode } from "../plugin.ts";
import { duplicateDefinitions, inDocumentOrder } from "../structure/issues.ts";
import { quotedProvisionReader } from "../structure/quoted-provision.ts";
import { restartedInstrumentStarts } from "../structure/restarted-instrument.ts";
import { attachedPartStarts } from "../structure/attached-parts.ts";
import { alternativeReader, choiceReader } from "../structure/alternative-clause.ts";
import { findingsOf } from "./structure-tree.ts";
import { patternsOf } from "./net-amount-mismatch.ts";

/** A clause to choose instead of another: named an alternative (alternative-clause-label) or one of numbered options (option-choice-label). */
const choicesOf = (doc: ProseDocument, source: string): ((node: StructureNode) => boolean) => {
  const isAlternative = alternativeReader(source, patternsOf(doc, "alternative-clause-label"));
  const isChoice = choiceReader(source, patternsOf(doc, "option-choice-label"));
  return (node) => isAlternative(node) || isChoice(node);
};

/** Definitions that are not the document's own: in a law's text set out under its address, or of a word that only takes up another (これに付随する活動). */
const othersOf = (doc: ProseDocument, tree: StructureNode, source: string): ((node: StructureNode) => boolean) => {
  const references = inDocumentOrder(tree).filter((node) => node.kind === "reference");
  const isQuoted = quotedProvisionReader(references, source, patternsOf(doc, "self-prefix"));
  const heads = patternsOf(doc, "anaphoric-term-head");
  return (node) => heads.some((head) => String(node.attrs["term"] ?? "").startsWith(head)) || isQuoted(node.span.start);
};

export const duplicateDefinition: Detector = (doc, options) => {
  const labels = patternsOf(doc, "attached-instrument-label");
  const partHeadings = [...patternsOf(doc, "unnumbered-heading"), ...patternsOf(doc, "self-reference-noun")];
  return findingsOf("duplicate-definition", (tree, source) => {
    const partStarts = [...attachedPartStarts(source, labels), ...restartedInstrumentStarts(tree, partHeadings)];
    return duplicateDefinitions(tree, partStarts, source, choicesOf(doc, source), othersOf(doc, tree, source));
  })(doc, options);
};
