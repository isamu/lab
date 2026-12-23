import type { Token } from "../plugin.ts";

/**
 * 文頭の主語と助動詞のあいだの読点（Each party, may end this contract）。主語の後ろに挿入を書きかけて、閉じる読点だけ残した跡。
 * 主語は限定詞から始まる名詞句で、前にあってよいのは文頭の副詞と読点だけ。読点の後ろは助動詞と動詞の原形。
 */

const ALL_LOWER = /^\p{Ll}+$/u;
/** 名詞句の中に立つ品詞。of は前置詞のうち名詞句を続けるもの（some of the skills）。 */
const PHRASE_POS = new Set(["DET", "ADJ", "NOUN", "PROPN", "NUM"]);
const HEAD_POS = new Set(["NOUN", "PROPN", "ADJ"]);
/** 文頭の、主語の前に読点で区切って立てる語（Instead, / Alternatively,）。 */
const OPENER_POS = new Set(["ADV", "INTJ"]);

const isDeterminer = (token: Token | undefined): boolean => token?.pos === "DET" || token?.features?.["Poss"] === "Yes";

const inPhrase = (token: Token | undefined): boolean =>
  token !== undefined &&
  (PHRASE_POS.has(token.pos) ||
    token.features?.["Poss"] === "Yes" ||
    token.surface.toLowerCase() === "of" ||
    (token.pos === "VERB" && token.features?.["VerbForm"] !== undefined));

const phraseStart = (tokens: readonly Token[], at: number): number => (inPhrase(tokens[at - 1]) ? phraseStart(tokens, at - 1) : at);

/** 主語が文の始まりか、文頭の副詞と読点の後ろにある。 */
const opensClause = (tokens: readonly Token[], start: number): boolean =>
  start === 0 || (start === 2 && tokens[1]?.surface === "," && OPENER_POS.has(tokens[0]?.pos ?? ""));

const isPlainVerb = (token: Token | undefined): boolean => token?.pos === "VERB" && token.features?.["VerbForm"] === undefined;

const verbAfter = (tokens: readonly Token[], at: number): Token | undefined =>
  tokens[at]?.pos === "ADV" || tokens[at]?.pos === "PART" ? verbAfter(tokens, at + 1) : tokens[at];

/** at の読点が主語と助動詞のあいだにあれば、主語の始まりの位置。無ければ undefined。 */
export const subjectCommaAt = (tokens: readonly Token[], at: number): number | undefined => {
  const [head, comma, modal] = [tokens[at - 1], tokens[at], tokens[at + 1]];
  if (comma?.surface !== "," || modal?.pos !== "AUX" || !ALL_LOWER.test(modal.surface) || !HEAD_POS.has(head?.pos ?? "")) return undefined;
  if (!isPlainVerb(verbAfter(tokens, at + 2))) return undefined;
  const start = phraseStart(tokens, at - 1);
  return isDeterminer(tokens[start]) && opensClause(tokens, start) ? start : undefined;
};
