import type { Span } from "../plugin.ts";
import { firstEndingAfter } from "../soft-break.ts";
import { seenTextOf } from "./fact-key.ts";
import { coversOffset, spanIndex, type SpanIndex } from "./spans.ts";

/** Stands for one character of code or of an image, so nothing is read across it. */
export const OPAQUE = "\uFFFC";

const LINE_BREAK = /\n[ \t]*(?:>[ \t]?)*/gu;
/** Spaces that keep a number and its unit on one line. */
const FIXED_SPACE = /[\u00A0\u2000-\u200A\u202F]/gu;
/** The same space as Markdown may spell it. */
const SPACE_REFERENCE = /&(?:nbsp|thinsp|#160|#xA0);/giu;
/** Two spaces before a line break make it a break the reader sees. */
const HARD_BREAK = "  ";
/** The indent of a wrapped line, once it is joined to the last one. */
const INDENT = "\uFFFB";
const SPACE_RUN = /[ \t\u3000\uFFFB]+/gu;
/** One space too many. A wider gap sets columns apart, so it stays. */
const DOUBLED = 2;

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
  /** The paragraphs of a Markdown document, where a single line break is shown as a space. undefined: plain text, which shows it. */
  readonly paragraphs: SpanIndex | undefined;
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

const isIn = (paragraphs: SpanIndex, at: number): boolean => coversOffset(paragraphs, at - 1) && coversOffset(paragraphs, at + 1);

const spaced = (found: string): string => ` ${INDENT.repeat(found.length - 1)}`;

/** The text with each line break inside a paragraph written as a space: only there does it just wrap a line. Same length. */
const unwrapped = (text: string, paragraphs: SpanIndex): string =>
  text.replace(LINE_BREAK, (found, at: number) => (text.slice(at - HARD_BREAK.length, at) === HARD_BREAK || !isIn(paragraphs, at) ? found : spaced(found)));

/** The unseen spans, without the line breaks that part two rows of a table or two blocks. */
const unseenIn = ({ text, unseen, paragraphs }: ReadingInput): readonly Span[] =>
  unseen.flatMap((span) =>
    paragraphs === undefined || isIn(paragraphs, span.start) || !text.slice(span.start, span.end).includes("\n")
      ? [span]
      : [...text.slice(span.start, span.end).matchAll(/[^\n]+/gu)].map((part) => ({
          start: span.start + part.index,
          end: span.start + part.index + part[0].length,
        })),
  );

/** What a reader does not see of a run of spaces: the padding of joined lines, and the second of two spaces. */
const extraIn = (run: string, start: number): Span[] => {
  const spaces = Array.from(run, (character, index) => ({ character, start: start + index, end: start + index + 1 }));
  const seen = spaces.filter(({ character }) => character !== INDENT);
  const second = seen.length === DOUBLED ? seen.slice(1) : [];
  return [...spaces.filter(({ character }) => character === INDENT), ...second].map((space) => ({ start: space.start, end: space.end }));
};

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
  const lined = input.paragraphs === undefined ? solid : unwrapped(solid.replace(SPACE_REFERENCE, spaced), input.paragraphs);
  const spaces = [...lined.matchAll(SPACE_RUN)].flatMap((run) => extraIn(run[0], run.index));
  const cuts = spanIndex([...unseenIn(input), ...spaces]);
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
