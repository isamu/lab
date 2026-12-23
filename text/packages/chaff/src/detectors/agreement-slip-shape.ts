import type { Token } from "../plugin.ts";

/** agreement-slip が見つけた所の形と、それを作る道具。 */

export type Slip = {
  readonly variant:
    | "number"
    | "possessive"
    | "determiner"
    | "conjunct"
    | "modal"
    | "partitive"
    | "able"
    | "perfect"
    | "auxiliary"
    | "quantity"
    | "subject"
    | "article"
    | "deadline"
    | "comma"
    | "and-comma"
    | "both"
    | "splice"
    | "separator"
    | "aside";
  readonly first: Token;
  readonly last: Token;
  readonly word: string;
  readonly verb?: string;
};

/** at の語から始まる slip を探す。無ければ undefined。 */
export type SlipFinder<Lists> = (source: string, tokens: readonly Token[], at: number, lists: Lists) => Slip | undefined;

const SPACE_ONLY = /^\s+$/u;

/** first から last まで、語のあいだが空白だけ。コードの印やリンクを挟めば別々の語。 */
export const joinedBySpace = (source: string, tokens: readonly Token[]): boolean =>
  tokens.slice(1).every((token, k) => SPACE_ONLY.test(source.slice(tokens[k]?.span.end ?? token.span.start, token.span.start)));

export const slipOf = (variant: Slip["variant"], source: string, first: Token, last: Token): Slip => ({
  variant,
  first,
  last,
  word: source.slice(first.span.start, last.span.end).replace(/\s+/gu, " "),
});
