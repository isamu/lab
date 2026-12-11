import type { StructureIssue } from "./issues.ts";
import type { StatedAmount } from "./stated-multiple.ts";
import { roundedMatches } from "./tax.ts";
import { escapeRegExp } from "../orthography.ts";

/**
 * A cost per head stated in a sentence (旅行代金は、1人あたり62,000円です, The trip costs £300 per student) and, in a later
 * sentence of the same section, a head count and a total (参加生徒は124名で、…総額は7,868,000円です): the total is the count
 * times the cost per head. Read only when the section states one cost per head, and the later sentence names a total, one
 * head count and one amount besides. Pure.
 */
export type PerHeadWords = {
  /** Words that make an amount a cost per head: before it (1人あたり) or after it (per student). */
  readonly perBefore: readonly string[];
  readonly perAfter: readonly string[];
  /** Words naming a total (総額, total). */
  readonly totals: readonly string[];
  /** Words a head count is written with after its number (名, 人, students). */
  readonly heads: readonly string[];
};

export type PerHeadText = {
  readonly text: string;
  readonly amounts: readonly StatedAmount[];
  /** Where each heading starts: a section ends there. */
  readonly headings: readonly number[];
};

const CENTS = 100;
/** How far before an amount the per-head word may end (1人あたり62,000円, 1人あたりの費用は62,000円). */
const PER_REACH = 8;
/** A sentence ends at its mark or at a blank line (a heading or a paragraph without one). */
const SENTENCE_END = /[。！？!?]|\.(?=\s|$)|\n[ \t]*\n/gu;
const NUMBER = String.raw`\d{1,3}(?:,\d{3})+|\d+`;
const LATIN = /^[A-Za-z]/u;
const NUMBERS = /\d[\d,.]*/gu;
const WRITTEN_NUMBER = /\d[\d,]*(?:\.\d+)?/u;

type Sentence = { readonly start: number; readonly end: number };

const sentencesOf = (text: string): Sentence[] => {
  const ends = [...text.matchAll(SENTENCE_END)].map((match) => match.index + match[0].length);
  return [0, ...ends].flatMap((start, index) => {
    const end = ends[index] ?? text.length;
    return end > start ? [{ start, end }] : [];
  });
};

const sectionOf = (offset: number, headings: readonly number[]): number => headings.filter((start) => start <= offset).length;

const lowered = (text: string): string => text.toLowerCase();

const isPerHead = (text: string, amount: StatedAmount, words: PerHeadWords): boolean => {
  const before = lowered(text.slice(Math.max(0, amount.offset - PER_REACH - Math.max(0, ...words.perBefore.map((word) => word.length))), amount.offset));
  const after = lowered(text.slice(amount.end)).trimStart();
  return (
    words.perBefore.some((word) => before.includes(lowered(word))) ||
    words.perAfter.some((word) => after.startsWith(lowered(word)) && !LATIN.test(after.charAt(word.length)))
  );
};

/** The head counts of a sentence: a number and a head word right after it (124名, 124 students). */
const headCountsIn = (sentence: string, words: PerHeadWords): { value: number; written: string }[] => {
  if (words.heads.length === 0) return [];
  const pattern = new RegExp(`(?<![\\d.,])(${NUMBER})[ \\t]?(?:${words.heads.map(escapeRegExp).join("|")})(?![A-Za-z])`, "giu");
  return [...sentence.matchAll(pattern)].map((match) => ({ value: Number((match[1] ?? "").replaceAll(",", "")), written: match[0] }));
};

/** How many numbers a sentence holds besides its amount: another one (9 teachers, 2泊) leaves the head count unsure. */
const numbersBesides = (sentence: string, amount: string): number => (sentence.replace(amount, " ").match(NUMBERS) ?? []).length;

const sameValue = (amounts: readonly StatedAmount[]): StatedAmount | undefined => {
  const first = amounts[0];
  return first !== undefined && amounts.every((amount) => amount.value === first.value && amount.currency === first.currency) ? first : undefined;
};

const writtenAt = (text: string, amount: StatedAmount): string => text.slice(amount.offset, amount.end);

const issueIn = (sentence: Sentence, perHead: StatedAmount, input: PerHeadText, words: PerHeadWords): StructureIssue[] => {
  const said = lowered(input.text.slice(sentence.start, sentence.end));
  const amounts = input.amounts.filter((amount) => amount.offset >= sentence.start && amount.end <= sentence.end);
  const counts = headCountsIn(input.text.slice(sentence.start, sentence.end), words);
  const [total, count] = [amounts[0], counts[0]];
  if (amounts.length !== 1 || counts.length !== 1 || total === undefined || count === undefined) return [];
  if (numbersBesides(input.text.slice(sentence.start, sentence.end), input.text.slice(total.offset, total.end)) !== 1) return [];
  if (!words.totals.some((word) => said.includes(lowered(word))) || total.currency !== perHead.currency || total.offset < perHead.offset) return [];
  const exactCents = count.value * perHead.value * CENTS;
  if (roundedMatches(Math.round(total.value * CENTS), exactCents)) return [];
  const written = writtenAt(input.text, total);
  const expected = written.replace(WRITTEN_NUMBER, (exactCents / CENTS).toLocaleString("en-US", { maximumFractionDigits: 2 }));
  const values = { written, quantity: count.written, price: writtenAt(input.text, perHead), expected };
  return [{ offset: total.offset, values }];
};

export const perHeadTotalMismatches = (input: PerHeadText, words: PerHeadWords): StructureIssue[] => {
  const perHeads = input.amounts.filter((amount) => isPerHead(input.text, amount, words));
  const sections = new Set(perHeads.map((amount) => sectionOf(amount.offset, input.headings)));
  return [...sections].flatMap((section) => {
    const perHead = sameValue(perHeads.filter((amount) => sectionOf(amount.offset, input.headings) === section));
    if (perHead === undefined) return [];
    return sentencesOf(input.text)
      .filter((sentence) => sectionOf(sentence.start, input.headings) === section && sentence.start >= perHead.end)
      .flatMap((sentence) => issueIn(sentence, perHead, input, words));
  });
};
