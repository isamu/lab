import { LABEL_GAP, matchAt } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";

// A unit word behind a number that may be no unit of it: 5 second graders, 5 HR specialists, 5 year 6 students.

/** How far behind a number the next number, and behind a word the next word, is looked for. */
const REACH_NUMBER = 24;
const REACH_WORD = 4;
const NEXT_LETTERS = /[ \t\u3000]?([A-Za-zＡ-Ｚａ-ｚ]+|\p{L}+)/uy;
/** A word of a language with spaces, behind a space or a hyphen. */
const WORD_NEXT = /^(?:\s|[-‐‑])\p{Script=Latin}/u;
/** min 2, min. 2 and 人数 = 5: a word right before a number may be its label (max 5 min 2). */
const OF_NEXT = new RegExp(`^\\s?\\p{L}+${LABEL_GAP}+\\p{Sc}?[0-9０-９]`, "u");

/** Whether the word at a place belongs to the number behind it. */
export const isOfNext = (text: string, at: number): boolean => OF_NEXT.test(text.slice(at, at + REACH_NUMBER));

/** Whether the word at a place, read as a unit, may be none. */
export const unsureUnitReader = ({ reading: { text }, words, isRespelledUnit }: NumberInput): ((at: number) => boolean) => {
  const otherWords = new Set(words.unitsOrWords.map((entry) => entry.pattern));
  /** Before another word it may say which graders. */
  const saysWhich = (word: string, end: number): boolean =>
    WORD_NEXT.test(text.slice(end, end + REACH_WORD)) && (otherWords.has(word.toLowerCase()) || isRespelledUnit(word));
  return (at) => {
    const next = matchAt(NEXT_LETTERS, text, at);
    return isOfNext(text, at) || (next !== null && saysWhich(next[1] ?? "", at + next[0].length));
  };
};
