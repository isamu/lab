import type { Token } from "../plugin.ts";

// max-ten: list commas a comma between two plain nouns does not show: before a numbered item (、（２）翻訳), between quoted terms that
// carry a bracketed note (「甲」（第2条）、「乙」（第3条）), after a range of articles (第三条から第五条まで、第七条), and in a row of
// verbs of one form (縮小したり、限定したり、制限したり).

const NOMINAL: ReadonlySet<string> = new Set(["NOUN", "PROPN", "NUM"]);
const OPENING_BRACKETS: ReadonlySet<string> = new Set(["（", "("]);
const CLOSING_BRACKETS: ReadonlySet<string> = new Set(["）", ")"]);
const QUOTE_CLOSERS: ReadonlySet<string> = new Set(["」", "』", "”"]);
const QUOTE_OPENERS: ReadonlySet<string> = new Set(["「", "『", "“"]);

/** A circled number after the first (②, cut together with a quotation it opens: ②「), or a number after one in brackets (（２）, （三）): a later item. */
const LATER_CIRCLED = /^[②-⑳❷-❿][「『]?$/u;
const LATER_NUMBER = /^(?:[2-9２-９]|[1-9１-９][0-9０-９]|[二三四五六七八九十])$/u;

const isSpace = (token: Token | undefined): boolean => token !== undefined && token.surface.trim() === "";

const wordBefore = (at: number, tokens: readonly Token[]): number => tokens.findLastIndex((token, index) => index < at && !isSpace(token));
const wordAfter = (at: number, tokens: readonly Token[]): number => tokens.findIndex((token, index) => index > at && !isSpace(token));

/** The index of the bracket that opens the note closed at `close`, brackets inside the note (（2-1（氏名）参照）) paired first. */
const openingOf = (close: number, tokens: readonly Token[]): number => {
  const depthAt = (token: Token): number => (CLOSING_BRACKETS.has(token.surface) ? 1 : 0) - (OPENING_BRACKETS.has(token.surface) ? 1 : 0);
  const scan = (at: number, depth: number): number => {
    const token = tokens[at];
    if (token === undefined) return -1;
    const left = depth + depthAt(token);
    return left === 0 ? at : scan(at - 1, left);
  };
  return scan(close, 0);
};

/** The index of the token an item ends with before its bracketed note, or undefined when no note stands before the comma. */
const notedEndBefore = (at: number, tokens: readonly Token[]): number | undefined => {
  const close = wordBefore(at, tokens);
  if (!CLOSING_BRACKETS.has(tokens[close]?.surface ?? "")) return undefined;
  const open = openingOf(close, tokens);
  return open === -1 ? undefined : wordBefore(open, tokens);
};

const opensLaterItem = (at: number, tokens: readonly Token[]): boolean => {
  const [mark, number, close] = tokens.slice(at, at + 3);
  if (LATER_CIRCLED.test(mark?.surface ?? "")) return true;
  return OPENING_BRACKETS.has(mark?.surface ?? "") && LATER_NUMBER.test(number?.surface ?? "") && CLOSING_BRACKETS.has(close?.surface ?? "");
};

const PREDICATE: ReadonlySet<string> = new Set(["VERB", "ADJ", "AUX"]);

/**
 * The item before the comma is a noun, a quotation, or either with a note. A noun with a predicate right before it (実現できない場合、（二）)
 * is a clause the reader still has to hold.
 */
const endsNamedItem = (at: number, tokens: readonly Token[]): boolean => {
  const end = notedEndBefore(at, tokens) ?? wordBefore(at, tokens);
  const token = tokens[end];
  if (token === undefined) return false;
  return QUOTE_CLOSERS.has(token.surface) || (NOMINAL.has(token.pos) && !PREDICATE.has(tokens[end - 1]?.pos ?? ""));
};

const beforeNumberedItem = (at: number, tokens: readonly Token[]): boolean => opensLaterItem(wordAfter(at, tokens), tokens) && endsNamedItem(at, tokens);

const betweenNotedQuotations = (at: number, tokens: readonly Token[]): boolean => {
  const end = notedEndBefore(at, tokens);
  return end !== undefined && QUOTE_CLOSERS.has(tokens[end]?.surface ?? "") && QUOTE_OPENERS.has(tokens[wordAfter(at, tokens)]?.surface ?? "");
};

const ARTICLE_PREFIX = "第";

/** A range of numbered articles closed by まで, and the next article after it. */
const afterArticleRange = (at: number, tokens: readonly Token[]): boolean => {
  const end = wordBefore(at, tokens);
  return tokens[end]?.surface === "まで" && NOMINAL.has(tokens[end - 1]?.pos ?? "") && tokens[wordAfter(at, tokens)]?.surface === ARTICLE_PREFIX;
};

/** Fewer verbs than this in a row are clauses that happen to end alike. */
const MIN_VERBS = 3;
const JOINER = "CCONJ";
const LISTING_ENDING = "たり";

/** The ending of a one-word verb (され of 翻訳され, したり of 限定したり), read back from the comma; undefined when it is not one. */
const verbEndingBefore = (at: number, tokens: readonly Token[]): { readonly ending: string; readonly noun: number } | undefined => {
  const noun = tokens.findLastIndex((token, index) => index < at && token.pos === "NOUN");
  const ending = tokens.slice(noun + 1, at);
  const verb = ending[0];
  if (noun === -1 || verb?.pos !== "VERB" || ending.some((token) => token.pos === "ADP" || token.pos === "PUNCT")) return undefined;
  return { ending: ending.map((token) => token.surface).join(""), noun };
};

/** The rows of commas whose verbs end alike, each verb after the first standing alone between two commas. */
const verbRows = (tokens: readonly Token[], commas: readonly number[]): { readonly commas: number[]; readonly ending: string }[] =>
  commas.reduce<{ readonly commas: number[]; readonly ending: string }[]>((rows, at) => {
    const verb = verbEndingBefore(at, tokens);
    const last = rows.at(-1);
    if (verb === undefined) return rows;
    const alone = last?.commas.at(-1) === verb.noun - 1;
    if (alone && last?.ending === verb.ending) last.commas.push(at);
    else rows.push({ commas: [at], ending: verb.ending });
    return rows;
  }, []);

/** A row of verbs of one form is a list when たり says so, or when a conjunction closes it (翻訳され、改変され、編集され、または). */
const verbSeriesCommas = (tokens: readonly Token[], commas: readonly number[]): number[] =>
  verbRows(tokens, commas)
    .filter((row) => row.commas.length >= MIN_VERBS)
    .filter((row) => row.ending.endsWith(LISTING_ENDING) || tokens[wordAfter(row.commas.at(-1) ?? 0, tokens)]?.pos === JOINER)
    .flatMap((row) => row.commas);

/** The indices of the commas that only separate the items of a list marked by numbers, notes, ranges or verbs of one form. */
export const numberedListCommas = (tokens: readonly Token[], isComma: (token: Token) => boolean): ReadonlySet<number> => {
  const commas = tokens.flatMap((token, at) => (isComma(token) ? [at] : []));
  const separates = (at: number): boolean => beforeNumberedItem(at, tokens) || betweenNotedQuotations(at, tokens) || afterArticleRange(at, tokens);
  return new Set([...commas.filter(separates), ...verbSeriesCommas(tokens, commas)]);
};
