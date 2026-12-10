import type { Span, Token } from "./plugin.ts";

const BLANK = /^\s*$/u;

/** 範囲をちょうど覆う、空白でない語。範囲の端が語の途中なら無い。範囲の始まりの語から maxTokens 語までを見る。 */
export const wordsCovering = (tokens: readonly Token[], startAt: ReadonlyMap<number, number>, span: Span, maxTokens: number): Token[] | undefined => {
  const first = startAt.get(span.start);
  if (first === undefined) return undefined;
  const window = tokens.slice(first, first + maxTokens);
  const covering = window.slice(0, window.findIndex((token) => token.span.end >= span.end) + 1);
  return covering.at(-1)?.span.end === span.end ? covering.filter((token) => !BLANK.test(token.surface)) : undefined;
};
