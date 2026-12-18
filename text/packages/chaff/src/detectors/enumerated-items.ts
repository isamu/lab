import type { Lexicon, Sentence, Token } from "../plugin.ts";
import { escapeRegExp } from "../orthography.ts";

/** The lexicon naming the brackets around an item's label: group open and group close. */
export const ENUMERATED_ITEM_LEXICON = "enumerated-item";

/** The brackets that hold an item's label ("(" and ")" in "(ii) ..."). */
export type LabelBrackets = { readonly open: string; readonly close: string };

type Label = { readonly at: number; readonly text: string };

type Numbering = (label: string) => number | undefined;

const ROMAN_DIGITS: Readonly<Record<string, number>> = { i: 1, v: 5, x: 10, l: 50, c: 100 };
const ROMAN = /^(?:c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/u;
const ARABIC = /^\d{1,3}$/u;
const LETTER_CODE_A = "a".charCodeAt(0) - 1;

const romanValue = (lower: string): number | undefined => {
  if (lower === "" || !ROMAN.test(lower)) return undefined;
  const digits = [...lower].map((digit) => ROMAN_DIGITS[digit] ?? 0);
  return digits.reduce((total, digit, at) => total + (digit < (digits[at + 1] ?? 0) ? -digit : digit), 0);
};

const ofCase =
  (pattern: RegExp, value: (label: string) => number | undefined): Numbering =>
  (label) =>
    pattern.test(label) ? value(label.toLowerCase()) : undefined;

/** The ways a label counts: one label may count in several ((i) is the ninth letter and the first Roman numeral). */
const NUMBERINGS: readonly Numbering[] = [
  (label) => (ARABIC.test(label) ? Number(label) : undefined),
  ofCase(/^[a-z]$/u, (label) => label.charCodeAt(0) - LETTER_CODE_A),
  ofCase(/^[A-Z]$/u, (label) => label.charCodeAt(0) - LETTER_CODE_A),
  ofCase(/^[ivxlc]+$/u, romanValue),
  ofCase(/^[IVXLC]+$/u, romanValue),
];

const MAX_LABEL_LENGTH = 6;

/** The bracketed labels standing after a space or at the start: "Section 3.2(b)" and "((1)" refer, they do not open an item. */
const labelsIn = (text: string, brackets: LabelBrackets): Label[] => {
  const label = new RegExp(`(?<=^|\\s)${escapeRegExp(brackets.open)}([0-9A-Za-z]{1,${MAX_LABEL_LENGTH}})${escapeRegExp(brackets.close)}`, "gu");
  return [...text.matchAll(label)].map((match) => ({ at: match.index, text: match[1] ?? "" }));
};

/** Whether the label continues a numbering: the label just before it in the same numbering stands earlier, or the one just after later. */
const inRun = (label: Label, labels: readonly Label[], numbering: Numbering): boolean => {
  const value = numbering(label.text);
  if (value === undefined) return false;
  return labels.some((other) => (other.at < label.at && numbering(other.text) === value - 1) || (other.at > label.at && numbering(other.text) === value + 1));
};

/**
 * Where the items of a list written inside a sentence open ("... (i) X, (ii) Y, and (iii) Z"): each bracketed label that
 * runs on from another, one up, in the same numbering. A lone label ("clause (iv)") or two that do not follow on
 * ("clauses (i)–(v)") is a reference, not an item. Offsets are into `text`.
 */
export const enumeratedItemStarts = (text: string, brackets: LabelBrackets): number[] => {
  const labels = labelsIn(text, brackets);
  return labels.filter((label) => NUMBERINGS.some((numbering) => inRun(label, labels, numbering))).map((label) => label.at);
};

/**
 * Where the first item of a list opens between `from` and `second`, the label of its second item: the earliest label there
 * that counts one where the label at `second` counts two ("(i)" for "(ii)", "(a)" for "(b)"). Offsets are into `text`.
 */
export const firstItemStart = (text: string, brackets: LabelBrackets, from: number, second: number): number | undefined => {
  const labels = labelsIn(text, brackets);
  const secondText = labels.find((label) => label.at === second)?.text ?? "";
  const numberings = NUMBERINGS.filter((numbering) => numbering(secondText) === 2);
  return labels.find((label) => label.at >= from && label.at < second && numberings.some((numbering) => numbering(label.text) === 1))?.at;
};

/** What stands between a separator (a comma, a semicolon) and the item it hands over to: "and", "or" or nothing. */
export const SEPARATOR_GAP = /^\s*(?:(?:and|or)\s+)?$/u;

/** The brackets the lexicon names, or none when it names no pair. */
export const bracketsOf = (lexicon: Lexicon): LabelBrackets | undefined => {
  const open = lexicon.find((entry) => entry.group === "open")?.pattern;
  const close = lexicon.find((entry) => entry.group === "close")?.pattern;
  return open === undefined || close === undefined ? undefined : { open, close };
};

/** Whether the token is a comma handing over to one of the items opening at `starts` (offsets into the sentence). */
const handsOver = (token: Token, sentence: Sentence, starts: readonly number[]): boolean => {
  const after = token.span.end - sentence.span.start;
  return starts.some((start) => start >= after && SEPARATOR_GAP.test(sentence.text.slice(after, start)));
};

/**
 * The counted tokens left once the commas that only list are set aside: those that hand over to an enumerated item
 * ("..., (ii) ...", "..., and (iii) ...") and those `inSeries` names. They are set aside only when they are most of the counted
 * commas: the sentence is then a list. Where clause and aside commas are the most, they cut it and every comma stays counted.
 */
export const withoutItemSeparators = (
  sentence: Sentence,
  counted: readonly Token[],
  lexicon: Lexicon,
  inSeries: (token: Token) => boolean = () => false,
): readonly Token[] => {
  const brackets = bracketsOf(lexicon);
  const starts = brackets === undefined ? [] : enumeratedItemStarts(sentence.text, brackets);
  const kept = counted.filter((token) => !inSeries(token) && !handsOver(token, sentence, starts));
  return (counted.length - kept.length) * 2 > counted.length ? kept : counted;
};
