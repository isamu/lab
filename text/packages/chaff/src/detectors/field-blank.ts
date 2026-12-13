import type { Lexicon } from "../plugin.ts";
import { joinedBlanks } from "./blank-runs.ts";

type Span = { readonly start: number; readonly end: number };

/** The placeholder-word group of a field whose value a blank mark leaves unfilled (件名：【お詫び】〇〇商品の…). */
export const BLANK_FIELD = "blank-field";

/** A field label at the head of a line, then a colon: the value after it. */
const FIELD_COLON = /^\s*[:：]/u;
/** A run of blank marks long enough to stand for a name: one ○ is a bullet or a numbering mark (第○回). */
const NAME_BLANK = /[○〇◯△]{2,}/gu;

const valueStart = (line: string, fields: Lexicon): number | undefined => {
  const indent = line.length - line.trimStart().length;
  const field = fields.find((entry) => line.startsWith(entry.pattern, indent));
  if (field === undefined) return undefined;
  const colon = FIELD_COLON.exec(line.slice(indent + field.pattern.length));
  return colon === null ? undefined : indent + field.pattern.length + colon[0].length;
};

const lineSpans = (line: string, offset: number, fields: Lexicon): Span[] => {
  const start = valueStart(line, fields);
  if (start === undefined) return [];
  return [...line.slice(start).matchAll(NAME_BLANK)].map((match) => ({
    start: offset + start + match.index,
    end: offset + start + match.index + match[0].length,
  }));
};

/**
 * Blank marks inside the value of a field such as a mail's subject line (件名：【お詫び】〇〇商品の納品遅延): the body fills
 * what the subject leaves blank, so the marks are a template blank, not an example inside a sentence. Spans index into text.
 */
export const fieldBlankSpans = (text: string, fields: Lexicon): Span[] => {
  if (fields.length === 0) return [];
  const found = text
    .split("\n")
    .reduce<{ readonly offset: number; readonly spans: Span[] }>(
      (state, line) => ({ offset: state.offset + line.length + 1, spans: [...state.spans, ...lineSpans(line, state.offset, fields)] }),
      { offset: 0, spans: [] },
    );
  return joinedBlanks(text, found.spans);
};
