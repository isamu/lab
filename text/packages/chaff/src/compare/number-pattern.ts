import type { Lexicon } from "../plugin.ts";

export const GAP = "[ \\t\\u3000]?";
export const LATIN_LETTER = /[A-Za-z]/u;
const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/gu;

/** The hyphens that join a compound: the keyboard's, and those that print. */
export const HYPHEN = "[-\\u2010\\u2011]";

/** 1,200, 12.5 or ３: a thousands separator only between groups of three, and a decimal part. */
const WHOLE_FIRST = /[0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?/u;
/** .5, but not the 5 of v.5, 2.3.5 or (a).5. */
const DOT_FIRST = /(?<![\p{L}\p{N}.)])\.\d+/u;
/** The digits of a number. */
export const NUMBER = new RegExp(`${DOT_FIRST.source}|${WHOLE_FIRST.source}`, "gu");

/** One of the words or marks, the longest first. A Latin word is a whole word. */
export const wordsPattern = (words: readonly string[]): string =>
  words
    .toSorted((left, right) => right.length - left.length)
    .map((word) => {
      const pattern = word.replace(REGEXP_SPECIAL, "\\$&");
      return LATIN_LETTER.test(word) ? `(?<![A-Za-z])${pattern}(?![A-Za-z])` : pattern;
    })
    .join("|");

/** What a sticky pattern matches at a place of the text. */
export const matchAt = (pattern: RegExp, text: string, at: number): RegExpExecArray | null => {
  pattern.lastIndex = at;
  return pattern.exec(text);
};

/** Where the first digit of a number stands: another reader takes .5 from its 5. */
export const digitOffset = (written: string): number => (written.startsWith(".") ? 1 : 0);

const NEXT_WORD = /[ \t]+([\p{L}\p{N}]+)/uy;

/** Whether a word follows that an amount does not run on into: people after "$2 to 3 million", but not in or per. */
export const isNounAfter = (continuations: Lexicon, text: string, at: number): boolean => {
  const word = matchAt(NEXT_WORD, text, at)?.[1]?.toLowerCase();
  return word !== undefined && !continuations.some((entry) => entry.pattern === word);
};

/** What may stand between a label and its number: the ". " of min. 2, " = " and " – ", but nothing that parts two statements or multiplies. */
export const LABEL_GAP = String.raw`[^\p{L}\p{N}\n|,，、。;；()（）「」×✕✖÷/／+＋±]`;
