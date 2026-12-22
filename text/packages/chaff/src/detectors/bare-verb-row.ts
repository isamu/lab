import type { Token } from "../plugin.ts";
import { isWord, itemsOf } from "./bare-word-list.ts";
import { isBareVerb } from "./run-on-rows.ts";

// Commas between single bare verbs ("stop, delay, block, seriously hinder the transfer"): a row of verbs, not clauses. Pure.

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";

/** The piece is one bare verb, maybe after the word that joins it on ("or stop", "delay"). */
const isSingleVerb = (words: readonly Token[], joiners: ReadonlySet<string>): boolean => {
  const rest = joiners.has(lower(words[0])) ? words.slice(1) : words;
  return rest.length === 1 && isBareVerb(rest[0]);
};

/** The piece opens with a bare verb, past its adverbs ("seriously hinder the transfer"). */
const opensWithVerb = (words: readonly Token[], joiners: ReadonlySet<string>): boolean =>
  isBareVerb(words.find((token) => token.pos !== "ADV" && !joiners.has(lower(token))));

/**
 * The commas after a piece that is one bare verb, when a verb opens the next piece and the row holds two such pieces or more.
 * A lone verb between commas cannot be a clause, so these commas list whatever else the sentence holds.
 */
export const bareVerbRowCommas = (tokens: readonly Token[], isComma: (token: Token) => boolean, joiners: ReadonlySet<string>): ReadonlySet<number> => {
  const pieces = itemsOf(tokens, isComma).map((item) => ({
    words: item.tokens.filter((token) => isWord(token) && !isComma(token)),
    commaAfter: item.commaAfter,
  }));
  const single = pieces.map((piece) => isSingleVerb(piece.words, joiners));
  return new Set(
    pieces.flatMap((piece, at) => {
      const next = pieces[at + 1];
      if (!single[at] || piece.commaAfter === undefined || next === undefined || !opensWithVerb(next.words, joiners)) return [];
      return single[at - 1] === true || single[at + 1] === true ? [piece.commaAfter] : [];
    }),
  );
};
