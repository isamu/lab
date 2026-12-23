import type { Span } from "../plugin.ts";
import { firstEndingAfter } from "../soft-break.ts";
import { seenTextOf } from "./fact-key.ts";
import { spanIndex, type SpanIndex } from "./spans.ts";

/** Stands for one character of code or of an image, so nothing is read across it. */
const OPAQUE = "\uFFFC";

const LINE_BREAK = /\n[ \t]*(?:>[ \t]?)*/gu;
/** Spaces that keep a number and its unit on one line. */
const FIXED_SPACE = /[\u00A0\u2007\u2009\u202F]/gu;
const isQuoted = (line: string): boolean => /^[ \t]*>/u.test(line);
/** Two spaces before a line break make it a break the reader sees. */
const HARD_BREAK = "  ";
/** What a line that goes on with the last one opens with: a word, a number, an amount or a dash of a range, never the mark of a list item, a table or a heading. */
const GOES_ON = [/^[\p{L}~〜～–—]/u, /^\p{Sc} ?[0-9０-９]/u, /^[*_]{1,3}[\p{L}\p{N}]/u, /^[0-9０-９]+(?![0-9０-９]|[.)][ \t])/u];
const LINE_OPENING = 40;
/** The indent of a wrapped line, once it is joined to the last one. */
const INDENT = "\uFFFB";
/** One space too many. A wider gap sets columns apart, so it stays. */
const EXTRA_SPACE = /(?<=(?<![ \t\u3000])[ \t\u3000])[ \t\u3000](?![ \t\u3000])|\uFFFB+/gu;

export type ReadingText = {
  /** The prose as one reads it: no marks of bold or of a link, a wrapped line as one line, two spaces as one. */
  readonly text: string;
  /** Where a place of the source stands in text. */
  readonly at: (sourceOffset: number) => number;
  /** Where a place of text stands in the source. */
  readonly sourceOf: (offset: number) => number;
};

export type ReadingInput = {
  readonly text: string;
  /** What is not prose, blanked in text. */
  readonly blanked: SpanIndex;
  /** What a reader of the rendered document never sees: the marks of bold and links, a line break that vanishes. */
  readonly unseen: readonly Span[];
  /** Markdown shows a single line break as a space; a plain-text document shows it. */
  readonly wraps: boolean;
};

const filled = (text: string, spans: readonly Span[]): string => {
  const parts: string[] = [];
  const cursor = spans.reduce((from, span) => {
    parts.push(text.slice(from, span.start), text.slice(span.start, span.end).replace(/[^\n]/g, OPAQUE));
    return span.end;
  }, 0);
  parts.push(text.slice(cursor));
  return parts.join("");
};

/** The text with each line break that only wraps a line written as a space. Same length. */
const unwrapped = (text: string): string =>
  text.replace(LINE_BREAK, (found, at: number) => {
    const next = at + found.length;
    const isBroken = at === 0 || text[at - 1] === "\n" || text.slice(at - HARD_BREAK.length, at) === HARD_BREAK;
    const isNewQuote = found.includes(">") && !isQuoted(text.slice(text.lastIndexOf("\n", at - 1) + 1, at));
    const goesOn = !isBroken && !isNewQuote && GOES_ON.some((opening) => opening.test(text.slice(next, next + LINE_OPENING)));
    return goesOn ? ` ${INDENT.repeat(found.length - 1)}` : found;
  });

/** How many characters of the source are gone before the end of each unseen span. */
const removedBefore = (cuts: SpanIndex): readonly number[] => {
  const counts = [0];
  cuts.reduce((total, cut) => {
    counts.push(total + cut.end - cut.start);
    return total + cut.end - cut.start;
  }, 0);
  return counts;
};

export const readingText = (input: ReadingInput): ReadingText => {
  const solid = filled(input.text, input.blanked).replace(FIXED_SPACE, " ");
  const lined = input.wraps ? unwrapped(solid) : solid;
  const spaces = [...lined.matchAll(EXTRA_SPACE)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
  const cuts = spanIndex([...input.unseen, ...spaces]);
  const removed = removedBefore(cuts);
  const seen = seenTextOf(lined, cuts);
  return {
    text: seen.text,
    at: (offset) => {
      const next = firstEndingAfter(cuts, offset);
      return Math.min(offset, cuts[next]?.start ?? offset) - (removed[next] ?? 0);
    },
    sourceOf: (offset) => seen.offsets[offset] ?? input.text.length,
  };
};
