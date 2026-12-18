// A page that holds two instruments, each under its own heading with its articles numbered again from 第１条: the terms of use,
// then the privacy policy. Each defines its own terms. Pure.
import type { StructureNode } from "../plugin.ts";

const BLANKS = /\s+/gu;
const WORDED_LABEL = /\p{L}/u;

/** 第１条 or Article 1. A bare "1." restarts in every section of one ordinary document, so it says nothing. */
const isFirstArticle = (node: StructureNode): boolean =>
  node.kind === "article" && node.address === "1" && WORDED_LABEL.test(String(node.attrs["label"] ?? ""));

const headingOf = (node: StructureNode): string => String(node.attrs["heading"] ?? "").replace(BLANKS, "");

/**
 * The offsets of the sections that open another instrument: a sibling before them already holds a 第１条 and they hold their own.
 * A section headed by a word for a part of the same instrument (partHeadings: 附則) restarts its numbers and is still that instrument.
 */
export const restartedInstrumentStarts = (tree: StructureNode, partHeadings: readonly string[]): number[] => {
  const parts = new Set(partHeadings);
  const starts: number[] = [];
  const pending: StructureNode[] = [tree];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    const holders = node.children.filter((child) => child.kind === "section" && child.children.some(isFirstArticle) && !parts.has(headingOf(child)));
    starts.push(...holders.slice(1).map((child) => child.span.start));
    pending.push(...node.children);
  }
  return starts;
};
