import type { Token } from "../plugin.ts";

const SINGLE_QUOTE = "'";

/** The marks a quotation's closing quote stands right after in American punctuation ('purposes,' 'general.'). */
const CLOSING_PUNCTUATION: ReadonlySet<string> = new Set([",", ".", ";", "?", "!"]);

const OPENS_WORD = /^[\p{L}\p{N}]/u;

const touches = (left: Token | undefined, right: Token | undefined): boolean => left !== undefined && right !== undefined && left.span.end === right.span.start;

/** A quote after a space (or first) and right before a word: it opens a quotation, where an apostrophe stands after letters. */
const opensQuotation = (tokens: readonly Token[], at: number): boolean => {
  const next = tokens[at + 1];
  return tokens[at]?.surface === SINGLE_QUOTE && !touches(tokens[at - 1], tokens[at]) && touches(tokens[at], next) && OPENS_WORD.test(next?.surface ?? "");
};

/**
 * A quote right after a comma or a stop and before a space (or last): it closes a quotation. No apostrophe follows a comma; a
 * plural possessive (students') follows letters.
 */
const closesQuotation = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.surface === SINGLE_QUOTE &&
  CLOSING_PUNCTUATION.has(tokens[at - 1]?.surface ?? "") &&
  touches(tokens[at - 1], tokens[at]) &&
  !OPENS_WORD.test(touches(tokens[at], tokens[at + 1]) ? (tokens[at + 1]?.surface ?? "") : "");

/**
 * Whether the comma right before the closing quote at `close` is the writer's: American punctuation puts the sentence's own
 * comma inside the quote ('the act,' increases), unless the comma lists the quotation with the next piece, an enumerator or
 * another quotation ((1) 'purposes,' (2) 'hours,').
 */
const isWritersComma = (tokens: readonly Token[], comma: number, close: number): boolean =>
  comma === close - 1 && tokens[close + 1]?.surface !== "(" && !opensQuotation(tokens, close + 1);

type Scan = { readonly pending: readonly number[] | undefined; readonly quoted: readonly number[] };

/**
 * The indices of the commas inside a quotation marked with straight single quotes and closed after its own punctuation
 * ('cannot, and therefore it does not intend to, prosecute'): someone else's words, as inside double quotes.
 * Only a quotation that closes right after a comma or a stop is read: an apostrophe never stands there, and a quote that
 * closes without one ('X' and) is passed over, so the commas after an apostrophe stay counted.
 */
export const singleQuotedCommas = (tokens: readonly Token[], isComma: (token: Token) => boolean): ReadonlySet<number> =>
  new Set(
    tokens.reduce<Scan>(
      (scan, token, at) => {
        if (opensQuotation(tokens, at)) return { pending: [], quoted: scan.quoted };
        if (scan.pending === undefined) return scan;
        if (closesQuotation(tokens, at))
          return { pending: undefined, quoted: [...scan.quoted, ...scan.pending.filter((comma) => !isWritersComma(tokens, comma, at))] };
        return isComma(token) ? { pending: [...scan.pending, at], quoted: scan.quoted } : scan;
      },
      { pending: undefined, quoted: [] },
    ).quoted,
  );
