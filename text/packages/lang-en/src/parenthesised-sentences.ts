import type { Span } from "chaffjs/plugin";
import { sentenceSpans } from "./sentence-split.ts";

/**
 * The splitter keeps a bracket pair inside one sentence, so an aside that stands between sentences and holds several
 * ("… can help. (In fact, it works. But it is hard.)") came out as one sentence. Such a span is cut where the splitter
 * cuts the text inside the brackets, only when every part closes with a stop and each part after the first starts with a
 * capital: an aside whose parts are not all whole sentences stays as written.
 */

const STOP_CLOSED = /[.?!]["'”’]*$/u;
const SENTENCE_HEAD = /^["'“‘]*\p{Lu}/u;

type Depth = { readonly depth: number; readonly close: number };

/** Where the "(" at 0 closes: the first ")" that brings the count of open brackets back to none. */
const closeOfFirst = (chars: readonly string[]): number =>
  chars.reduce<Depth>(
    (state, char, index) => {
      if (state.close >= 0) return state;
      const depth = state.depth + Number(char === "(") - Number(char === ")");
      return { depth, close: depth === 0 ? index : -1 };
    },
    { depth: 0, close: -1 },
  ).close;

/** Whether the sentence is one aside: the "(" at 0 is closed by the last character and by nothing before it. */
const isOneAside = (sentence: string): boolean => {
  const chars = Array.from(sentence);
  return chars[0] === "(" && closeOfFirst(chars) === chars.length - 1;
};

const isWholeSentence = (text: string, index: number): boolean => STOP_CLOSED.test(text) && (index === 0 || SENTENCE_HEAD.test(text));

/** span cut at the sentence ends inside an aside that fills it; unmarked is text with the stops the splitter must not cut at masked. */
export const splitParenthesisedSentences = (text: string, unmarked: string, span: Span): Span[] => {
  if (!isOneAside(text.slice(span.start, span.end))) return [span];
  const innerStart = span.start + 1;
  const inner = sentenceSpans(unmarked.slice(innerStart, span.end - 1)).map((part) => ({ start: innerStart + part.start, end: innerStart + part.end }));
  if (inner.length < 2 || !inner.every((part, index) => isWholeSentence(text.slice(part.start, part.end), index))) return [span];
  return inner.map((part, index) => ({ start: index === 0 ? span.start : part.start, end: index === inner.length - 1 ? span.end : part.end }));
};
