import { escapeRegExp } from "../orthography.ts";

// A range opened by a word and closed by a mark ("from Sept-May", "between $5-$30"): the word asks for its own joint ("to", "and").

export type RangeTerm = "name" | "number";

/** lead … joint, and what the two ends of a range after the lead may be. */
export type MarkFrame = { readonly lead: string; readonly joint: string; readonly terms: readonly RangeTerm[] };

export type FramedRange = { readonly offset: number; readonly written: string; readonly lead: string; readonly joint: string };

const AMOUNT = "[$£€¥]?[0-9]+(?:[.,][0-9]+)?";

/** An abbreviated name's full stop is read only on the first end; on the last end it closes the sentence. */
const termPattern = (terms: readonly RangeTerm[], names: readonly string[], stop: string): string => {
  const parts = [
    ...(terms.includes("name") && names.length > 0 ? [`(?:${names.map(escapeRegExp).join("|")})${stop}`] : []),
    ...(terms.includes("number") ? [AMOUNT] : []),
  ];
  return parts.length === 0 ? "" : `(?:${parts.join("|")})`;
};

/** The lead as written or capitalised at the head of a sentence; names stay case-sensitive, so the modal "may" is never May. */
const leadPattern = (lead: string): string => `(?:${escapeRegExp(lead)}|${escapeRegExp(lead.charAt(0).toUpperCase() + lead.slice(1))})`;

const framedBy = (text: string, frame: MarkFrame, joiner: string, names: readonly string[]): FramedRange[] => {
  const term = termPattern(frame.terms, names, "");
  if (term === "") return [];
  const first = termPattern(frame.terms, names, "\\.?");
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${leadPattern(frame.lead)}\\s+${first}\\s?(?:${joiner})\\s?${term}(?![\\p{L}\\p{N}]|[.,:/\\-–][0-9])`, "gu");
  // A joint word right after makes the range one end of a larger frame ("between 2019-20 and 2021-22").
  const jointNext = new RegExp(`^\\s+${escapeRegExp(frame.joint)}(?![\\p{L}])`, "u");
  return [...text.matchAll(pattern)]
    .filter((match) => !jointNext.test(text.slice(match.index + match[0].length)))
    .map((match) => ({ offset: match.index, written: match[0], lead: frame.lead, joint: frame.joint }));
};

/** Ranges that a frame's lead opens and a range mark closes, unless the joint word follows. Names are matched as written. */
export const framedMarkRanges = (text: string, frames: readonly MarkFrame[], marks: readonly string[], names: readonly string[]): FramedRange[] => {
  if (marks.length === 0) return [];
  const joiner = marks
    .toSorted((left, right) => right.length - left.length)
    .map(escapeRegExp)
    .join("|");
  return frames.flatMap((frame) => framedBy(text, frame, joiner, names)).toSorted((left, right) => left.offset - right.offset);
};
