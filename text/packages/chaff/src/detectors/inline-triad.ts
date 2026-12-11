// inline-triad: three short phrases strung on commas with no and / or (the table, the conversation, the feeling of
// being cared for), counted per length of the document. Pure. A list joined by and / or is left out: human prose
// writes those as often as generated prose. The words that open a clause rather than an item, and the words that make
// two items parallel, come from the word list.
import type { Detector, Finding, Lexicon, ProseDocument, Sentence, Span } from "../plugin.ts";
import { isWithinAny, QUOTATION_MARKS, quotedIn } from "../quoted-span.ts";
import { rateOver } from "./lexicon.ts";
import { japaneseTriads } from "./inline-triad-ja.ts";

export type TriadWords = {
  readonly heads: ReadonlySet<string>;
  readonly conjunctions: ReadonlySet<string>;
  readonly determiners: ReadonlySet<string>;
  readonly suffixes: readonly string[];
};
export type Triad = { readonly start: number; readonly end: number; readonly matched: string };
type Part = { readonly text: string; readonly start: number };
type Clause = { readonly parts: readonly Part[]; readonly afterColon: boolean };

/** The longest a middle item runs, and the last one, which may carry the rest of its clause. */
const ITEM_MAX_WORDS = 5;
const LAST_ITEM_MAX_WORDS = 7;
/** Fewer than this many in a document, and one turn of phrase decides the density. */
export const MIN_TRIADS = 3;
const THREE = 3;
const CLAUSE_BREAKS = /[;:—–()[\]"“”]/gu;
const OPENS_ITEMS = new Set([":", "—", "–"]);
const DIGIT = /\d/u;
const LOWER_START = /^\p{Ll}/u;
const CLOSING_MARKS: ReadonlySet<string> = new Set([".", "!", "?", "…"]);

const withoutClosingMarks = (text: string): string => (CLOSING_MARKS.has(text.at(-1) ?? "") ? withoutClosingMarks(text.slice(0, -1)) : text);

const wordsIn = (text: string): string[] =>
  text
    .trim()
    .split(/\s+/u)
    .filter((word) => word !== "");
const firstWord = (text: string): string => (wordsIn(text)[0] ?? "").toLowerCase().replace(/[^\p{L}']/gu, "");

const partsOf = (text: string, start: number): Part[] => {
  const pieces = text.split(",");
  return pieces.map((piece, at) => ({ text: piece, start: start + pieces.slice(0, at).reduce((sum, before) => sum + before.length + 1, 0) }));
};

/** The clauses of a sentence, split at the marks that close a phrase, each with its comma-separated parts. */
export const clausesOf = (text: string): Clause[] => {
  const ends = [...[...text.matchAll(CLAUSE_BREAKS)].map((match) => match.index), text.length];
  return ends.map((end, at) => {
    const start = at === 0 ? 0 : (ends[at - 1] ?? 0) + 1;
    return { parts: partsOf(text.slice(start, end), start), afterColon: OPENS_ITEMS.has(text.charAt(start - 1)) };
  });
};

/** A short phrase that can be an item: no figure (dates, amounts, addresses), no and / or, not a clause's opening word. */
const isItem = (text: string, maxWords: number, words: TriadWords): boolean => {
  const count = wordsIn(text).length;
  return (
    count > 0 &&
    count <= maxWords &&
    !DIGIT.test(text) &&
    !wordsIn(text).some((word) => words.conjunctions.has(word.toLowerCase())) &&
    !words.heads.has(firstWord(text))
  );
};

/** The items after the opening one start in lower case: a capitalised run is a name, a title or an address (Jane Roe, Director, GDS). */
const isLaterItem = (text: string, maxWords: number, words: TriadWords): boolean => LOWER_START.test(text.trim()) && isItem(text, maxWords, words);

/** How many items the run ending at parts[at] and the two after it has: a part too long or opening a clause holds the first item at its end. */
const itemsBefore = (parts: readonly Part[], at: number, words: TriadWords): number => {
  const part = parts[at];
  if (part === undefined || part.text.trim() === "" || DIGIT.test(part.text)) return 0;
  return isItem(part.text, ITEM_MAX_WORDS, words) ? 1 + itemsBefore(parts, at - 1, words) : 1;
};

const hasSuffix = (word: string, suffixes: readonly string[]): boolean => suffixes.some((suffix) => word.length > suffix.length && word.endsWith(suffix));

/** Two items in the same form: the same first word, a determiner each, or the same ending (chopping, stirring). */
const areParallel = (left: string, right: string, words: TriadWords): boolean => {
  const [first, second] = [firstWord(left), firstWord(right)];
  if (first === second) return true;
  if (words.determiners.has(first) && words.determiners.has(second)) return true;
  return words.suffixes.some((suffix) => hasSuffix(first, [suffix]) && hasSuffix(second, [suffix]));
};

/** One word said again (an old, old, old fight; repeat, repeat, repeat): emphasis, not three items. */
const repeatsOneWord = (opening: string, middle: string, last: string): boolean => {
  const word = middle.trim().toLowerCase();
  return [wordsIn(opening).at(-1), wordsIn(last)[0]].some((other) => other !== undefined && withoutClosingMarks(other.toLowerCase()) === word);
};

const lastWordsOf = (text: string): string => wordsIn(text).slice(-ITEM_MAX_WORDS).join(" ");

const triadOf = (clause: Clause, words: TriadWords): Triad | undefined => {
  const { parts } = clause;
  const [opening, middle, last] = parts.slice(-THREE);
  if (parts.length < THREE || opening === undefined || middle === undefined || last === undefined) return undefined;
  if (!isLaterItem(last.text, LAST_ITEM_MAX_WORDS, words) || !isLaterItem(middle.text, ITEM_MAX_WORDS, words)) return undefined;
  if (repeatsOneWord(opening.text, middle.text, last.text) || itemsBefore(parts, parts.length - THREE, words) !== 1) return undefined;
  const listOpened = clause.afterColon && parts.length === THREE && isItem(opening.text, ITEM_MAX_WORDS, words);
  if (!listOpened && !areParallel(middle.text, last.text, words)) return undefined;
  const first = lastWordsOf(opening.text);
  const start = opening.start + opening.text.lastIndexOf(first);
  return { start, end: last.start + last.text.trimEnd().length, matched: [first, middle.text.trim(), withoutClosingMarks(last.text.trim())].join(", ") };
};

/** The triads in one sentence's text, with positions in that text. */
export const inlineTriads = (text: string, words: TriadWords): Triad[] =>
  clausesOf(text).flatMap((clause) => {
    const triad = triadOf(clause, words);
    return triad === undefined ? [] : [triad];
  });

const patternsIn = (lexicon: Lexicon, group: string): string[] => lexicon.filter((entry) => entry.group === group).map((entry) => entry.pattern.toLowerCase());

export const triadWordsOf = (lexicon: Lexicon): TriadWords => ({
  heads: new Set(patternsIn(lexicon, "head")),
  conjunctions: new Set(patternsIn(lexicon, "conjunction")),
  determiners: new Set(patternsIn(lexicon, "determiner")),
  suffixes: patternsIn(lexicon, "suffix"),
});

type Hit = { readonly sentence: Sentence; readonly triad: Triad; readonly offset: number };

const inList = (doc: ProseDocument, offset: number): boolean => doc.listSpans.some((span) => offset >= span.start && offset < span.end);

const triadsOf = (doc: ProseDocument, sentence: Sentence, words: TriadWords): Triad[] =>
  doc.language === "ja" ? japaneseTriads(sentence, words) : inlineTriads(sentence.text, words);

const hitsIn = (doc: ProseDocument, sentence: Sentence, words: TriadWords): Hit[] => {
  const quoted: readonly Span[] = quotedIn(sentence, QUOTATION_MARKS);
  return triadsOf(doc, sentence, words)
    .map((triad) => ({ sentence, triad, offset: sentence.span.start + triad.start }))
    .filter((hit) => !inList(doc, hit.offset) && !isWithinAny(quoted, { start: hit.offset, end: sentence.span.start + hit.triad.end }));
};

const findingOf = (hit: Hit, count: number, density: number, limit: number): Finding => ({
  rule: "inline-triad",
  severity: "info",
  line: 0,
  column: 0,
  quote: hit.sentence.text.trim(),
  values: { matched: hit.triad.matched, count, density, limit, offset: hit.offset },
});

/** Every triad once the document holds enough of them, more per 1000 words than the limit. */
export const inlineTriad: Detector = (doc, options): Finding[] => {
  const words = triadWordsOf(doc.lexicons["inline-triad"] ?? []);
  const hits = doc.sentences.filter((sentence) => sentence.embeddedLanguage === undefined).flatMap((sentence) => hitsIn(doc, sentence, words));
  const density = hits.length < MIN_TRIADS ? undefined : rateOver(doc, hits.length, options.limit);
  return density === undefined ? [] : hits.map((hit) => findingOf(hit, hits.length, density, options.limit));
};
