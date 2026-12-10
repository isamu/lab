import type { Token } from "./plugin.ts";

/**
 * source の上の範囲をちょうど覆う語の読みをつないだもの。記号の語は読まない。覆えないか、読めない語があれば無い。
 * 範囲の始まりの語から maxTokens 語までを見る。
 */
export const tokenSpanReading = (tokens: readonly Token[], maxTokens: number): ((start: number, end: number) => string | undefined) => {
  const startAt = new Map(tokens.map((token, index) => [token.span.start, index]));
  return (start, end) => {
    const first = startAt.get(start);
    if (first === undefined) return undefined;
    const window = tokens.slice(first, first + maxTokens);
    const covering = window.slice(0, window.findIndex((token) => token.span.end >= end) + 1);
    if (covering.at(-1)?.span.end !== end) return undefined;
    const readings = covering.filter((token) => token.pos !== "PUNCT").map((token) => token.reading);
    return readings.every((reading) => reading !== undefined && reading !== "") ? readings.join("") : undefined;
  };
};
