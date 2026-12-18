import type { Token } from "../plugin.ts";
import { isWord, itemsOf } from "./bare-word-list.ts";
import { nounRow, participleRow, predicateRow, prepositionRow, verbRow, type Row, type RunOnWords } from "./run-on-rows.ts";

export type RunOnMarks = { readonly opens: ReadonlySet<string>; readonly closes: ReadonlySet<string>; readonly quotes: ReadonlySet<string> };

type Place = { readonly inBrackets: boolean; readonly inQuotes: boolean };

/** Whether each token stands inside brackets and inside a quotation; a straight quote opens and closes alike, so every mark flips. */
const placesOf = (tokens: readonly Token[], marks: RunOnMarks): Place[] =>
  tokens.reduce<{ depth: number; quoted: boolean; places: Place[] }>(
    (scan, { surface }) => {
      const depth = marks.closes.has(surface) ? Math.max(scan.depth - 1, 0) : scan.depth;
      scan.places.push({ inBrackets: scan.depth > 0 || marks.opens.has(surface), inQuotes: scan.quoted });
      return { depth: marks.opens.has(surface) ? depth + 1 : depth, quoted: marks.quotes.has(surface) ? !scan.quoted : scan.quoted, places: scan.places };
    },
    { depth: 0, quoted: false, places: [] },
  ).places;

/** One piece of the sentence between two commas outside brackets and quotations, without what the brackets hold. */
type Piece = { readonly words: readonly Token[]; readonly commaAfter: number | undefined };

const touches = (left: Token | undefined, right: Token): boolean => left?.span.end === right.span.start;

/** A hyphenated compound is one word, of its last part's kind (actively-at-work requirements, worn-out). */
const withoutCompoundParts = (held: readonly Token[]): Token[] =>
  held.filter((token, at) => {
    const hyphen = held[at + 1];
    const next = held[at + 2];
    return token.surface !== "-" && !(hyphen?.surface === "-" && next !== undefined && touches(token, hyphen) && touches(hyphen, next));
  });

/** A quoted word is read as a noun: the quotation names a thing, whatever words it holds ("road shows"). */
const piecesOf = (tokens: readonly Token[], isComma: (token: Token) => boolean, marks: RunOnMarks): Piece[] => {
  const places = new Map(placesOf(tokens, marks).map((place, at) => [tokens[at], place]));
  const cuts = (token: Token): boolean => isComma(token) && places.get(token)?.inBrackets !== true && places.get(token)?.inQuotes !== true;
  return itemsOf(tokens, cuts).map(({ tokens: held, commaAfter }) => ({
    words: withoutCompoundParts(held)
      .filter((token) => isWord(token) && !isComma(token) && places.get(token)?.inBrackets !== true)
      .map((token) => (places.get(token)?.inQuotes === true ? { ...token, pos: "NOUN" } : token)),
    commaAfter,
  }));
};

const ROWS: readonly Row[] = [nounRow, prepositionRow, verbRow, predicateRow, participleRow];

/**
 * The indices of the commas that separate the items of a series whose items, or whose last item, run on past the few words
 * series-commas.ts reads. Such a row is told from clauses only by its parallel shape, so the caller sets its commas aside
 * only where the commas that list are most of the sentence's.
 */
export const runOnSeriesCommas = (tokens: readonly Token[], isComma: (token: Token) => boolean, words: RunOnWords, marks: RunOnMarks): ReadonlySet<number> => {
  if (words.joiners.size === 0) return new Set();
  const pieces = piecesOf(tokens, isComma, marks);
  const held = pieces.map((piece) => piece.words);
  const commasFrom = (first: number, last: number): number[] => pieces.slice(first, last).flatMap((piece) => piece.commaAfter ?? []);
  return new Set(
    held.flatMap((_, last) =>
      ROWS.flatMap((row) => {
        const first = last === 0 ? undefined : row(held, last, words);
        return first === undefined ? [] : commasFrom(first, last);
      }),
    ),
  );
};
