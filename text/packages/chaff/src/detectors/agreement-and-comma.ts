import type { Token } from "../plugin.ts";

/**
 * and の直後の読点と、文を閉じる最後の名前（Ruby and, Ruby on Rails.）。and の後ろに挿入を書きかけて消した跡。
 * 読点の後ろが名詞で始まり、文の終わりまで名詞句だけが続くときだけ数える。挿入（and, of course, Django）や節（and, paper is optional）は数えない。
 */

const NAME_POS = new Set(["NOUN", "PROPN"]);
/** 最後の名詞句の中に立つ品詞。 */
const TAIL_POS = new Set(["NOUN", "PROPN", "ADP", "ADJ", "DET", "NUM"]);
const SENTENCE_END = new Set([".", "!", "?"]);

const isTail = (token: Token, index: number, tokens: readonly Token[]): boolean =>
  TAIL_POS.has(token.pos) || (index === tokens.length - 1 && SENTENCE_END.has(token.surface));

/** at の and が、名詞と、読点と文末までの名詞句のあいだにあれば true。 */
export const andCommaAt = (tokens: readonly Token[], at: number): boolean => {
  const [before, and, comma, after] = [tokens[at - 1], tokens[at], tokens[at + 1], tokens[at + 2]];
  if (and?.surface.toLowerCase() !== "and" || comma?.surface !== "," || !NAME_POS.has(before?.pos ?? "") || !NAME_POS.has(after?.pos ?? "")) return false;
  return tokens.slice(at + 2).every((token, k, tail) => isTail(token, k, tail));
};
