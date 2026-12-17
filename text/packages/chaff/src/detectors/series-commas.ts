import type { Token } from "../plugin.ts";
import { isWord, itemsOf, type Item } from "./bare-word-list.ts";
import { parallelSeriesCommas } from "./series-parallel.ts";

/** A middle item longer than this, in words, is a clause of its own, not one item of a series. */
const SERIES_ITEM_MAX_WORDS = 6;

const wordsOf = (item: Item): readonly Token[] => item.tokens.filter(isWord);

/** The words that close a series ("and"), open a clause instead of an item ("which"), or lead an item's noun ("the"). */
export type SeriesWords = { readonly joiners: ReadonlySet<string>; readonly clauseOpeners: ReadonlySet<string>; readonly leads: ReadonlySet<string> };

const isShort = (item: Item): boolean => {
  const count = wordsOf(item).length;
  return count > 0 && count <= SERIES_ITEM_MAX_WORDS;
};

const firstWord = (item: Item): string => wordsOf(item)[0]?.surface.toLowerCase() ?? "";

/** Fewer short noun items than this in a row, with no joining word to close them, may be clauses (In 2020, the firm grew). */
const MIN_OPEN_LIST_ITEMS = 4;

const NOUN_HEADS: ReadonlySet<string> = new Set(["NOUN", "PROPN", "NUM", "ADJ"]);

/** What makes an item a clause or a phrase rather than a thing: a verb or a pronoun anywhere, a preposition or a subordinator first. */
const CLAUSE_POS: ReadonlySet<string> = new Set(["VERB", "AUX", "PRON"]);
const PHRASE_OPENING_POS: ReadonlySet<string> = new Set(["ADP", "SCONJ"]);

const isClauseWord = (token: Token): boolean => CLAUSE_POS.has(token.pos);

/** A participle names a kind of thing ("money received"), not a clause. */
const isClauseWordBesideParticiple = (token: Token): boolean => isClauseWord(token) && token.features?.["VerbForm"] !== "Part";

/** An item that holds a noun or an adjective and no clause word, and does not open with a preposition ("In 2020"); any word may lead. */
const namesThing = (item: Item, leads: ReadonlySet<string>, isClause: (token: Token) => boolean): boolean => {
  const words = wordsOf(item);
  const head = words.find((token) => !leads.has(token.surface.toLowerCase()));
  return head !== undefined && !PHRASE_OPENING_POS.has(head.pos) && words.some((token) => NOUN_HEADS.has(token.pos)) && !words.some(isClause);
};

/** A middle item may run longer when it only names a thing ("unemployment and workers' compensation and veterans' benefits"). */
const LONG_NOUN_ITEM_MAX_WORDS = 10;

const isLongNounItem = (item: Item, leads: ReadonlySet<string>): boolean =>
  wordsOf(item).length <= LONG_NOUN_ITEM_MAX_WORDS && namesThing(item, leads, isClauseWordBesideParticiple);

/** A short item, or a longer one naming a thing, that does not open a clause ("which took an hour" is an aside, not an item). */
const isMiddleItem = (item: Item, words: SeriesWords): boolean =>
  !words.clauseOpeners.has(firstWord(item)) && (isShort(item) || isLongNounItem(item, words.leads));

/**
 * A short item that names a thing ("the south of England", "the far east"): it holds a noun or an adjective, no verb or
 * pronoun, and does not open with a preposition ("In 2020"). The tagger reads some nouns as adverbs (south), so any word may lead.
 */
const isNounItem = (item: Item, leads: ReadonlySet<string>): boolean => isShort(item) && namesThing(item, leads, isClauseWord);

/**
 * The last item of a series: it opens with a joining word and goes on ("and C", not the "and" of "and, seeing nobody,"), or
 * is short and holds one after its first word ("B and C").
 */
const closesSeries = (item: Item, joiners: ReadonlySet<string>): boolean => {
  const words = wordsOf(item).map((token) => token.surface.toLowerCase());
  if (joiners.has(words[0] ?? "")) return words.length > 1;
  return isShort(item) && words.slice(1).some((word) => joiners.has(word));
};

/** How many middle items stand right before the item at `last`. */
const middleRunBefore = (items: readonly Item[], last: number, words: SeriesWords): number => {
  const breaks = items.findLastIndex((item, index) => index < last && !isMiddleItem(item, words));
  return last - 1 - Math.max(breaks, 0);
};

/** The commas of the series that ends at `last`: after its first item, which may be long (We bought A), and after each middle item. */
const commasOfSeries = (items: readonly Item[], last: number, words: SeriesWords): number[] => {
  const middle = middleRunBefore(items, last, words);
  if (middle === 0) return [];
  return items.slice(last - middle - 1, last).flatMap((item) => (item.commaAfter === undefined ? [] : [item.commaAfter]));
};

/** The commas of each run of short noun items long enough to be a list without a joining word, and the comma before the run. */
const openListCommas = (items: readonly Item[], leads: ReadonlySet<string>): number[] =>
  items
    .reduce<number[][]>((runs, item, at) => (isNounItem(item, leads) ? [...runs.slice(0, -1), [...(runs.at(-1) ?? []), at]] : [...runs, []]), [[]])
    .filter((run) => run.length >= MIN_OPEN_LIST_ITEMS)
    .flatMap((run) => [(run[0] ?? 0) - 1, ...run])
    .flatMap((at) => {
      const comma = items[at]?.commaAfter;
      return comma === undefined ? [] : [comma];
    });

/**
 * The indices of the commas that separate the items of a series closed by a joining word ("A, B, and C"; "A, B or C"), where
 * every middle item is short and none opens a clause, and of a run of short noun items long enough to be a list without one. A pair ("We left, and they stayed") is not a series: its comma joins two clauses.
 */
export const seriesCommas = (tokens: readonly Token[], isComma: (token: Token) => boolean, words: SeriesWords): ReadonlySet<number> => {
  if (words.joiners.size === 0) return new Set();
  const items = itemsOf(tokens, isComma);
  const closed = items.flatMap((item, at) => (at > 1 && closesSeries(item, words.joiners) ? commasOfSeries(items, at, words) : []));
  return new Set([...closed, ...openListCommas(items, words.leads), ...parallelSeriesCommas(items, words.joiners)]);
};

/** The commas next to an item with no word: what stood there was taken out (code, a link), so the comma cuts nothing. */
export const emptyItemCommas = (tokens: readonly Token[], isComma: (token: Token) => boolean): ReadonlySet<number> => {
  const items = itemsOf(tokens, isComma);
  const isEmpty = (item: Item | undefined): boolean => item !== undefined && wordsOf(item).length === 0;
  return new Set(items.flatMap((item, at) => (item.commaAfter !== undefined && (isEmpty(item) || isEmpty(items[at + 1])) ? [item.commaAfter] : [])));
};

/** The marks after which the commas only list (a colon), the brackets whose commas belong to an aside, and the quotation marks. */
export type AsideMarks = {
  readonly colons: ReadonlySet<string>;
  readonly opens: ReadonlySet<string>;
  readonly closes: ReadonlySet<string>;
  readonly quotes: ReadonlySet<string>;
};

/** How deep in brackets each token stands; a close with nothing open is passed over. */
const bracketDepths = (tokens: readonly Token[], marks: AsideMarks): number[] =>
  tokens.reduce<{ depth: number; depths: number[] }>(
    (scan, token) => {
      const depth = marks.closes.has(token.surface) ? Math.max(scan.depth - 1, 0) : scan.depth;
      scan.depths.push(depth);
      return { depth: marks.opens.has(token.surface) ? depth + 1 : depth, depths: scan.depths };
    },
    { depth: 0, depths: [] },
  ).depths;

/** Whether each token stands inside a quotation. A straight quote mark opens and closes alike, so every mark flips the state. */
const quotedFlags = (tokens: readonly Token[], quotes: ReadonlySet<string>): boolean[] =>
  tokens.reduce<{ inside: boolean; flags: boolean[] }>(
    (scan, token) => {
      scan.flags.push(scan.inside);
      return { inside: quotes.has(token.surface) ? !scan.inside : scan.inside, flags: scan.flags };
    },
    { inside: false, flags: [] },
  ).flags;

const surfaceBefore = (tokens: readonly Token[], at: number): string =>
  tokens.findLast((token, index) => index < at && token.surface.trim() !== "")?.surface ?? "";

const surfaceAfter = (tokens: readonly Token[], at: number): string => tokens.find((token, index) => index > at && token.surface.trim() !== "")?.surface ?? "";

/**
 * A comma that lists quoted or bracketed pieces: right after a quotation ("A" for "B", "C" for "D"), or between a closing and
 * an opening bracket (§2(g)(1), (3), (4)).
 */
const listsMarkedPieces = (tokens: readonly Token[], at: number, marks: AsideMarks): boolean => {
  const before = surfaceBefore(tokens, at);
  return marks.quotes.has(before) || (marks.closes.has(before) && marks.opens.has(surfaceAfter(tokens, at)));
};

/**
 * The commas after a colon, which hands over to a list, the commas inside brackets or a quotation, which hold an aside, a
 * list or someone else's words, and the commas that list quoted or bracketed pieces.
 */
export const asideCommas = (tokens: readonly Token[], isComma: (token: Token) => boolean, marks: AsideMarks): ReadonlySet<number> => {
  if (marks.colons.size === 0 && marks.opens.size === 0 && marks.quotes.size === 0) return new Set();
  const colon = tokens.findIndex((token) => marks.colons.has(token.surface));
  const depths = bracketDepths(tokens, marks);
  const quoted = quotedFlags(tokens, marks.quotes);
  const isAside = (at: number): boolean => (colon !== -1 && at > colon) || (depths[at] ?? 0) > 0 || quoted[at] === true || listsMarkedPieces(tokens, at, marks);
  return new Set(tokens.flatMap((token, at) => (isComma(token) && isAside(at) ? [at] : [])));
};
