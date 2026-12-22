// A name the document writes in lower case throughout (minikube, kubectl), capitalised once inside a sentence ("delete the
// Minikube VM"). Only a word the dictionary does not know and the document also writes as code (a command, `minikube start`)
// is read: a known word capitalised mid-sentence is often another thing on purpose (a Service object beside a service), and
// a coined word that is never code is as often a term capitalised for emphasis (Multilateralism). A capital after a
// capitalised word or before one is a title or a heading in title case, not a slip.
import { isKnownWord, type Speller } from "../spelling.ts";
import type { Found } from "./name-variant-two-things.ts";

export type LowercaseNameSlip = { readonly offset: number; readonly name: string; readonly usual: string };

type Word = { readonly text: string; readonly offset: number };

/** The lower-case form is written this often at least. */
const MIN_LOWERCASE = 3;
/** The capitalised form inside sentences is at most this share of the lower-case uses. */
const MINORITY_SHARE = 1 / 3;

const WORD = /[\p{L}\p{N}][\p{L}\p{N}_-]*/gu;
const LOWER_WORD = /^\p{Ll}[\p{Ll}\p{N}]*$/u;
const CAPITALISED = /^\p{Lu}[\p{Ll}\p{N}]+$/u;
const TITLE_CASE = /^\p{Lu}\p{Ll}/u;
const ONLY_SPACE = /^[ \t]+$/u;

const wordsOf = (text: string): Word[] => [...text.matchAll(WORD)].map((match) => ({ text: match[0], offset: match.index }));

const between = (text: string, left: Word, right: Word): string => text.slice(left.offset + left.text.length, right.offset);

/** Capitalised between a lower-case word and a word that is not in title case, on one line. */
const isInsideSentence = (text: string, words: readonly Word[], at: number): boolean => {
  const before = words[at - 1];
  const word = words[at];
  const after = words[at + 1];
  if (before === undefined || word === undefined || !LOWER_WORD.test(before.text) || !ONLY_SPACE.test(between(text, before, word))) return false;
  return after === undefined || !TITLE_CASE.test(after.text) || !ONLY_SPACE.test(between(text, word, after));
};

const FENCE = /^\s*(?:```|~~~)/u;

/** The code of one line outside a fence: the parts between backticks. */
const inlineCodeOf = (line: string): string[] => line.split("`").filter((_, at) => at % 2 === 1);

/** The words written as code: in a fenced block or between backticks. */
export const codeWordsOf = (source: string): Set<string> => {
  const code = source.split("\n").reduce<{ readonly inFence: boolean; readonly parts: string[] }>(
    (state, line) => {
      if (FENCE.test(line)) return { inFence: !state.inFence, parts: state.parts };
      state.parts.push(...(state.inFence ? [line] : inlineCodeOf(line)));
      return state;
    },
    { inFence: false, parts: [] },
  );
  return new Set(code.parts.flatMap((part) => wordsOf(part).map((word) => word.text)));
};

/** The capitalised forms, inside sentences, of coined words written as code that the text otherwise writes in lower case. */
export const lowercaseNameSlipsIn = (text: string, isCoined: (word: string) => boolean, codeWords: ReadonlySet<string>): LowercaseNameSlip[] => {
  const words = wordsOf(text);
  const lowerCounts = words
    .filter((word) => LOWER_WORD.test(word.text))
    .reduce((counts, word) => counts.set(word.text, (counts.get(word.text) ?? 0) + 1), new Map<string, number>());
  const capitals = words.flatMap((word, at) => (CAPITALISED.test(word.text) && isInsideSentence(text, words, at) ? [word] : []));
  return capitals.flatMap((word): LowercaseNameSlip[] => {
    const usual = word.text.toLowerCase();
    const lower = lowerCounts.get(usual) ?? 0;
    const capitalised = capitals.filter((other) => other.text === word.text).length;
    if (lower < MIN_LOWERCASE || capitalised > lower * MINORITY_SHARE || !codeWords.has(usual) || !isCoined(usual)) return [];
    return [{ offset: word.offset, name: word.text, usual }];
  });
};

/** The findings, when the document's language has a dictionary to tell a coined word. */
export const lowercaseNameFindingsOf = (source: string, prose: string, speller: Speller | undefined): Found[] =>
  speller === undefined
    ? []
    : lowercaseNameSlipsIn(prose, (word) => !isKnownWord(word, speller), codeWordsOf(source)).map((slip) => ({ ...slip, kind: "spelling" }));
