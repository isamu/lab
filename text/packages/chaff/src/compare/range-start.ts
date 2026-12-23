import { preOrder } from "../tree-walk.ts";
import type { Lexicon, StructureNode } from "../plugin.ts";
import { unitKey } from "./tree-atoms.ts";

/** A quantity as the language package read it: its value and unit. */
type Quantity = { readonly value: number; readonly unit: string };

/** Reads the number that opens a range (the 2 of 2〜3分) as the quantity it is, or undefined where no range opens. */
export type RangeStartReader = (written: string, end: number) => { readonly value: string; readonly unit: string } | undefined;

const MARKS = ["〜", "～", "~", "-", "‐", "－", "–", "—"];
const GAP = "[ \\t\\u3000]?";
const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/gu;
/** How much longer than the start the end of a range may be written. */
const MAX_DIGITS = 16;
const LEADING_NUMBER = /^[0-9０-９][0-9０-９,，.．]*/u;

/** The digits as one number: １，２００ and 1,200 are 1200. */
export const numberOf = (written: string): number => Number(written.normalize("NFKC").replace(/,/gu, ""));

const quantitiesByStart = (tree: StructureNode): ReadonlyMap<number, Quantity> =>
  new Map(
    preOrder(tree).flatMap((node): [number, Quantity][] => {
      const unit = node.kind === "quantity" ? unitKey(String(node.attrs["unit"] ?? "")) : "";
      return unit === "" ? [] : [[node.span.start, { value: Number(node.attrs["value"]), unit }]];
    }),
  );

const connectorOf = (words: Lexicon): RegExp => {
  const joiners = [...MARKS, ...words.map((entry) => entry.pattern)].map((joiner) => joiner.replace(REGEXP_SPECIAL, "\\$&"));
  return new RegExp(`${GAP}(?:${joiners.join("|")})${GAP}`, "uy");
};

/**
 * 2〜3万円 writes 万 once for both ends, 800〜1万円 for its end only: the start shares it unless that would put it past
 * the end.
 */
const shared = (start: number, endWritten: number, end: number): number => {
  const scaled = (start * end) / endWritten;
  return Number.isFinite(scaled) && scaled <= end ? scaled : start;
};

/**
 * A range writes its unit once, after its end. The number that opens it counts the same thing, so it is the fact 2分,
 * not a bare 2 that any other 2 could stand for. words: the language's words that join two quantities (2 to 3 minutes).
 */
export const rangeStarts = (text: string, tree: StructureNode | undefined, words: Lexicon): RangeStartReader => {
  const quantities = tree === undefined ? new Map<number, Quantity>() : quantitiesByStart(tree);
  const connector = connectorOf(words);
  return (written, end) => {
    connector.lastIndex = end;
    const at = end + (connector.exec(text)?.[0].length ?? 0);
    const closing = at === end ? undefined : quantities.get(at);
    const endWritten = LEADING_NUMBER.exec(text.slice(at, at + written.length + MAX_DIGITS))?.[0];
    if (closing === undefined || endWritten === undefined) return undefined;
    return { value: String(shared(numberOf(written), numberOf(endWritten), closing.value)), unit: closing.unit };
  };
};
