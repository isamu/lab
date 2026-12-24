import { spansOfType } from "../markdown-read.ts";
import type { MarkdownNode } from "../markdown-node.ts";
import type { Lexicon, Span, StructurePatterns } from "../plugin.ts";
import { GAP, matchAt, wordsPattern } from "./number-pattern.ts";

const BREAK_TAG = /^<br\s*\/?>$/iu;
const LETTER = /^\p{Lo}$/u;
const DIGIT = /[0-9０-９]/u;
const REACH = 24;

export type BreakInput = {
  readonly root: MarkdownNode | undefined;
  readonly source: string;
  readonly structure: StructurePatterns | undefined;
  /** 万 and million. */
  readonly magnitudes: Lexicon;
  /** What an amount goes on with behind its digits: 万, million, 円, dollars. */
  readonly amountWords: Lexicon;
  /** Whether a word list knows the word at the start of a text as a unit (GB, 世帯). */
  readonly isUnit: (text: string) => boolean;
};

/**
 * The `<br>` tags inside one amount, which narrow table cells are full of: 2万<br>5千円, 2<br>million, 25,000<br>人. Digits
 * behind digits are two numbers.
 */
export const amountBreaks = ({ root, source, structure, magnitudes, amountWords, isUnit }: BreakInput): readonly Span[] => {
  if (root === undefined) return [];
  const goesOn = amountWords.length === 0 ? undefined : new RegExp(`(?:${wordsPattern(amountWords.map((entry) => entry.pattern))})`, "uy");
  const scaled = magnitudes.length === 0 ? undefined : new RegExp(`[0-9０-９]${GAP}(?:${wordsPattern(magnitudes.map((entry) => entry.pattern))})$`, "u");
  const isMagnitude = (character: string): boolean => LETTER.test(character) && structure?.number?.(character) !== undefined;
  // One is a number for any unit, and "1" before it would make another number of digits.
  const startsUnit = (text: string): boolean =>
    !DIGIT.test(text.slice(0, 1)) && (isUnit(text) || structure?.quantities(`1 ${text}`)[0]?.start === 0 || structure?.quantities(`1${text}`)[0]?.start === 0);
  const continues = (text: string): boolean => (goesOn !== undefined && matchAt(goesOn, text, 0) !== null) || startsUnit(text);
  return spansOfType(root, "html").filter((span) => {
    if (!BREAK_TAG.test(source.slice(span.start, span.end))) return false;
    const before = source.slice(Math.max(0, span.start - REACH), span.start).trimEnd();
    const after = source.slice(span.end, span.end + REACH).trimStart();
    if (DIGIT.test(before.slice(-1))) return continues(after);
    const isAmount = isMagnitude(before.slice(-1)) && DIGIT.test(before);
    if (isAmount && DIGIT.test(after.slice(0, 1))) return true;
    return (isAmount || scaled?.test(before) === true) && continues(after);
  });
};
