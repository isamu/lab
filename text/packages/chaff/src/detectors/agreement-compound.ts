import type { Token } from "../plugin.ts";

/** 限定詞と名詞のあいだの、数とハイフンと単数の名詞を詰めて書いた修飾語（a 3-phase features の 3-phase）。 */

const HYPHENS: ReadonlySet<string> = new Set(["-", "‐", "‑"]);
/** 数・ハイフン・名詞。 */
export const COMPOUND_TOKENS = 3;

const touches = (left: Token, right: Token): boolean => left.span.end === right.span.start;

/** at から数の複合の修飾語が始まるか。複数の名詞（a 5-minutes walk）は、それ自体が書き損じかもしれないので数えない。 */
export const numberCompoundAt = (tokens: readonly Token[], at: number): boolean => {
  const [number, hyphen, noun] = tokens.slice(at, at + COMPOUND_TOKENS);
  if (number?.pos !== "NUM" || hyphen === undefined || noun?.pos !== "NOUN" || !HYPHENS.has(hyphen.surface)) return false;
  return noun.features?.["Number"] !== "Plur" && touches(number, hyphen) && touches(hyphen, noun);
};

export const compoundLengthAt = (tokens: readonly Token[], at: number): number => (numberCompoundAt(tokens, at) ? COMPOUND_TOKENS : 0);

/** 名詞句の後ろの and / or と数（a 3-phase feature and 8 months）。数は新しい句を始めるので、前の名詞句はそこで終わっている。 */
export const beforeCounted = (tokens: readonly Token[], at: number): boolean => tokens[at]?.pos === "CCONJ" && tokens[at + 1]?.pos === "NUM";
