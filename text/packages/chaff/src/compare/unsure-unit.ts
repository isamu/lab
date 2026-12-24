import { LABEL_GAP, matchAt } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";

// A unit word behind a number that may be no unit of it: 5 second graders, 5 HR specialists, 5 year 6 students.

/** How far behind a number the next number, and behind a word the next word, is looked for. */
const REACH_NUMBER = 24;
const REACH_WORD = 8;
const NEXT_LETTERS = /[ \t\u3000]?([A-Za-zＡ-Ｚａ-ｚ]+|\p{L}+)/uy;
/** The end of the sentence or the cell. */
const PHRASE_END = /^[ \t]*(?:$|[.。|)）])/u;
/** The end of the line, where the next goes on with no word. */
const LINE_END = /^[ \t]*\r?\n(?:[ \t]*\r?\n|(?!\s*\p{L}))/u;
const endsPhrase = (rest: string): boolean => PHRASE_END.test(rest) || LINE_END.test(rest);
/** 1 second and 0.5 second are times; the 5 second of a vote is a rank. */
const ONE_OR_LESS = /(?:^|[^\d.,])(?:1(?:\.0+)?|0?\.\d+)[\s-]*$/u;
/** 5 kilovolt-amperes, 5 kW·h, 5 kW h and 120 mm Hg: the word is only a part of the unit. 5 mg a day has an article. */
const COMPOUND = /^(?:[-‐‑]\p{L}|[·・･⋅•∙][ \t]?[A-Za-z]|[ \t](?:\p{Lu}\p{Ll}|[b-z])(?![A-Za-z]))/u;
/** min 2, min. 2 and 人数 = 5: a word right before a number may be its label (max 5 min 2). */
const OF_NEXT = new RegExp(`^\\s?\\p{L}+${LABEL_GAP}+\\p{Sc}?[0-9０-９]`, "u");

/** Whether the word at a place belongs to the number behind it. */
export const isOfNext = (text: string, at: number): boolean => OF_NEXT.test(text.slice(at, at + REACH_NUMBER));

/** Whether the word at a place, read as a unit, may be none. */
export const unsureUnitReader = ({ reading: { text }, words, isRespelledUnit }: NumberInput): ((at: number) => boolean) => {
  const otherWords = new Set(words.unitsOrWords.map((entry) => entry.pattern));
  const isOrdinal = (word: string, at: number): boolean =>
    otherWords.has(word.toLowerCase()) && !ONE_OR_LESS.test(text.slice(Math.max(0, at - REACH_NUMBER), at).normalize("NFKC"));
  /** With more of the phrase behind it, it may say which graders (5 HR/IT specialists; 5 HR, 3 IT). */
  const saysWhich = (word: string, end: number): boolean =>
    (otherWords.has(word.toLowerCase()) || isRespelledUnit(word)) && !endsPhrase(text.slice(end, end + REACH_WORD));
  const isNoUnit = (written: string, at: number, end: number): boolean => {
    const word = written.normalize("NFKC");
    return COMPOUND.test(text.slice(end, end + REACH_WORD)) || isOrdinal(word, at) || saysWhich(word, end);
  };
  return (at) => {
    const next = matchAt(NEXT_LETTERS, text, at);
    return isOfNext(text, at) || (next !== null && isNoUnit(next[1] ?? "", at, at + next[0].length));
  };
};
