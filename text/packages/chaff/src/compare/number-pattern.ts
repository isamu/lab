export const GAP = "[ \\t\\u3000]?";
export const LATIN_LETTER = /[A-Za-z]/u;
const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/gu;

/** 1,200 or 12.5 or ３: the digits, a thousands separator only between groups of three, and a decimal part. */
export const NUMBER = /[0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?/gu;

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
