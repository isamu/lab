// A run of "-" or "=" that a page writes as text (a separator inside a mail template, in a <p> broken by <br>) lands
// on its own line directly under a line of text, where Markdown reads it as a setext underline: the text above becomes
// a heading. Escaping the run's first character keeps it text, on the same line. A run after a blank line or a
// heading, and a line inside a fenced code block, stay as they are. Pure.

/** The shapes Markdown takes as a setext underline once a line is trimmed. */
const UNDERLINE = /^(?:-+|=+)$/u;

const ATX_HEADING = /^#{1,6}(?: |$)/u;

const FENCE = /^`{3,}$/u;

// A drawn line that is not under text is a thematic break, and a line under a thematic break is not under text.
const THEMATIC_BREAK = /^([-*_])(?: *\1){2,} *$/u;

const isTextLine = (line: string | undefined): boolean => line !== undefined && line !== "" && !ATX_HEADING.test(line) && !THEMATIC_BREAK.test(line);

// aboveIsCode: the line above is in a fenced code block or is one of its fences, so nothing under it is under text.
type Scan = { readonly lines: string[]; readonly fence: string | undefined; readonly aboveIsCode: boolean };

const fenceAfter = (line: string, fence: string | undefined): string | undefined => {
  if (fence === undefined) return FENCE.test(line) ? line : undefined;
  return line === fence ? undefined : fence;
};

// The line above is read as written out, so that a run under an escaped run ("text", "\---", "---") is escaped too.
const scanned = (scan: Scan, line: string): Scan => {
  const escape = !scan.aboveIsCode && UNDERLINE.test(line) && isTextLine(scan.lines.at(-1));
  scan.lines.push(escape ? `\\${line}` : line);
  const fence = fenceAfter(line, scan.fence);
  return { lines: scan.lines, fence, aboveIsCode: scan.fence !== undefined || fence !== undefined };
};

/** Each "-" or "=" run directly under a line of text, outside a code fence, escaped so that it stays text. */
export const withUnderlinesEscaped = (lines: readonly string[]): string[] =>
  lines.reduce<Scan>(scanned, { lines: [], fence: undefined, aboveIsCode: false }).lines;
