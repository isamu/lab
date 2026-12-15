import type { CodeFence } from "./detectors/code-fences.ts";
import type { Span } from "./plugin.ts";

/**
 * A code block at least this many lines long is a listing (a config file, a script) that a reader sees as part of its
 * section's bulk. A command or two on a line reads like a line of the text and leaves the section's size as it was.
 */
export const LISTING_MIN_LINES = 5;

const BLANKS = /\s+/gu;

/** The characters, blanks left out, of the listings that open inside a section. Shorter code blocks count nothing. */
export const listingChars = (fences: readonly CodeFence[], span: Span): number =>
  fences
    .filter((fence) => fence.start >= span.start && fence.start < span.end && fence.lines.length >= LISTING_MIN_LINES)
    .reduce((sum, fence) => sum + fence.lines.join("").replace(BLANKS, "").length, 0);
