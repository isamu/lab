import { preOrder } from "../tree-walk.ts";
import type { Lexicon, StructureNode } from "../plugin.ts";
import { unitKey, type TreeFacts } from "./tree-atoms.ts";

/** A quantity as the language package read it: its value and unit. */
type Quantity = { readonly value: number; readonly unit: string };

/** Reads the number that opens a range (the 2 of 2〜3分) as the quantity it is, or undefined where no range opens. */
export type RangeStartReader = (written: string, end: number) => { readonly value: string; readonly unit: string } | undefined;

const MARKS = ["〜", "～", "~", "-", "‐", "－", "–", "—"];
/** At most two spaces: code is blanked with spaces, at least three for its marks and one letter, and a range does not run over code. */
const GAP = "[ \\t\\u3000]{0,2}";
/** A digit glued to a letter is part of a name (A2 — 3 minutes), not the start of a range. */
const LATIN_LETTER = /[A-Za-z]/u;
const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/gu;
const LEADING_NUMBER = /[0-9０-９][0-9０-９,，.．]*/uy;

/** The digits as one number: １，２００ and 1,200 are 1200. */
export const numberOf = (written: string): number => Number(written.normalize("NFKC").replace(/,/gu, ""));

/** Only the quantities compare counts as facts (taken): the 3時 of 3時30分 is part of a time. */
const quantitiesByStart = (tree: StructureNode, taken: ReadonlySet<number>): ReadonlyMap<number, Quantity> =>
  new Map(
    preOrder(tree).flatMap((node): [number, Quantity][] => {
      const unit = node.kind === "quantity" ? unitKey(String(node.attrs["unit"] ?? "")) : "";
      return unit === "" || !taken.has(node.span.start) ? [] : [[node.span.start, { value: Number(node.attrs["value"]), unit }]];
    }),
  );

const connectorOf = (words: Lexicon): RegExp => {
  const joiners = [...MARKS, ...words.map((entry) => entry.pattern)].map((joiner) => joiner.replace(REGEXP_SPECIAL, "\\$&"));
  return new RegExp(`${GAP}(?:${joiners.join("|")})${GAP}`, "iuy");
};

/**
 * 2〜3万円 writes 万 once for both ends, 800〜1万円 for its end only: the start shares it unless that would put it past
 * the end.
 */
const shared = (start: number, endWritten: number, end: number): number => {
  const magnitude = end / endWritten;
  return Number.isInteger(magnitude) && start * magnitude <= end ? start * magnitude : start;
};

const numberAt = (text: string, at: number): string | undefined => {
  LEADING_NUMBER.lastIndex = at;
  return LEADING_NUMBER.exec(text)?.[0];
};

/**
 * A range writes its unit once, after its end. The number that opens it counts the same thing, so it is the fact 2分,
 * not a bare 2 that any other 2 could stand for. facts: what the structure reader
 * found. words: the language's words that join two quantities (2 to 3 minutes).
 */
export const rangeStarts = (text: string, tree: StructureNode | undefined, facts: TreeFacts, words: Lexicon): RangeStartReader => {
  const taken = new Set(facts.taken.map((span) => span.start));
  const quantities = tree === undefined ? new Map<number, Quantity>() : quantitiesByStart(tree, taken);
  const connector = connectorOf(words);
  return (written, end) => {
    if (LATIN_LETTER.test(text.charAt(end - written.length - 1))) return undefined;
    connector.lastIndex = end;
    const joiner = connector.exec(text)?.[0];
    const at = end + (joiner?.length ?? 0);
    const closing = joiner === undefined ? undefined : quantities.get(at);
    const endWritten = closing === undefined ? undefined : numberAt(text, at);
    if (closing === undefined || endWritten === undefined) return undefined;
    return { value: String(shared(numberOf(written), numberOf(endWritten), closing.value)), unit: closing.unit };
  };
};
