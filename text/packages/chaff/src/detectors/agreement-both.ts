import type { Token } from "../plugin.ts";

/**
 * both の後ろに三つ並べた名詞句（both the open edition, the paid editions, and the hosted service）。both は二つにしか使わない。
 * 三つを足した書き換えで both を消し忘れた跡。三つとも限定詞から始まり、読点と「, and」で区切られたものだけを数える。
 */

const isDeterminer = (token: Token | undefined): boolean => token?.pos === "DET" || token?.features?.["Poss"] === "Yes";

/** 名詞句の中に立つ品詞。of の後ろには限定詞も立つ（version of the app）。 */
const PHRASE_POS = new Set(["ADJ", "NOUN", "PROPN", "NUM"]);
const HEAD_POS = new Set(["NOUN", "PROPN"]);

const inPhrase = (tokens: readonly Token[], at: number): boolean => {
  const token = tokens[at];
  if (token === undefined) return false;
  if (PHRASE_POS.has(token.pos) || token.surface.toLowerCase() === "of") return true;
  return isDeterminer(token) && tokens[at - 1]?.surface.toLowerCase() === "of";
};

/** at の限定詞から始まる名詞句の後ろの位置。名詞で終わらなければ undefined。 */
const phraseEnd = (tokens: readonly Token[], at: number): number | undefined => {
  if (!isDeterminer(tokens[at])) return undefined;
  const end = tokens.findIndex((_, index) => index > at && !inPhrase(tokens, index));
  const stop = end === -1 ? tokens.length : end;
  return stop > at + 1 && HEAD_POS.has(tokens[stop - 1]?.pos ?? "") ? stop : undefined;
};

/** at の both の後ろに三つの名詞句があれば、and の位置。無ければ undefined。 */
export const bothOfThreeAt = (tokens: readonly Token[], at: number): number | undefined => {
  if (tokens[at]?.surface.toLowerCase() !== "both") return undefined;
  const first = phraseEnd(tokens, at + 1);
  if (first === undefined || tokens[first]?.surface !== ",") return undefined;
  const second = phraseEnd(tokens, first + 1);
  if (second === undefined || tokens[second]?.surface !== "," || tokens[second + 1]?.surface.toLowerCase() !== "and") return undefined;
  return isDeterminer(tokens[second + 2]) ? second + 1 : undefined;
};
