import { escapeRegExp } from "./orthography.ts";
import type { Paragraph, Sentence } from "./plugin.ts";

// A paragraph opened by a note's label (（注1）…をもって算定。 / ※ …を計上。) is a note to a table or a figure, written in the
// clipped style of notes, not body text. Pure.

/** The paragraph-head pattern: a label word with an optional number, bracketed or closed by a bracket, a colon or a space; or a mark. */
const labelPattern = (words: readonly string[], marks: readonly string[]): RegExp | undefined => {
  const alternatives = [
    ...(words.length === 0
      ? []
      : [`[（(](?:${words.map(escapeRegExp).join("|")})[\\d０-９]{0,3}[）)]`, `(?:${words.map(escapeRegExp).join("|")})[\\d０-９]{0,3}[）)：:\\u3000 ]`]),
    ...marks.map(escapeRegExp),
  ];
  return alternatives.length === 0 ? undefined : new RegExp(`^[ \\t\\u3000]*(?:${alternatives.join("|")})`, "u");
};

/** The number of a note's item right after its label (（注）１．, ※3:). */
const ITEM_NUMBER = /^[ \t\u3000]*[\d０-９]{1,2}[．.、:：]?/u;

/**
 * How many characters, spaces left out, the note's label at the head of a text takes, with the item number after it
 * (（注）１．システム… gives 5). 0 when the text does not open with one. The label numbers a note; it is no word of the note.
 */
export const noteLabelLength = (text: string, words: readonly string[], marks: readonly string[]): number => {
  const label = labelPattern(words, marks)?.exec(text)?.[0];
  if (label === undefined) return 0;
  const number = ITEM_NUMBER.exec(text.slice(label.length))?.[0] ?? "";
  return `${label}${number}`.replace(/\s+/gu, "").length;
};

/** The sentences of the paragraphs that open with a note's label. words are label words (注), marks are note marks (※). */
export const labelledNoteSentences = (
  source: string,
  paragraphs: readonly Paragraph[],
  words: readonly string[],
  marks: readonly string[],
): ReadonlySet<Sentence> => {
  const pattern = labelPattern(words, marks);
  if (pattern === undefined) return new Set();
  return new Set(
    paragraphs.filter((paragraph) => pattern.test(source.slice(paragraph.span.start, paragraph.span.end))).flatMap((paragraph) => paragraph.sentences),
  );
};
