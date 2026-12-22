import type { Token } from "../plugin.ts";

/**
 * 助動詞（will / can）の後ろの、原形でない動詞（will sent / can only made）。過去形や分詞に書き換えて、助動詞を消し忘れた跡。
 * 解析器が AUX と読むのは法の助動詞だけ（be / have / do は VERB）。
 */

/** 助動詞の前のこの品詞は、助動詞を名詞にする（your will / a can）。疑問の語の後ろは倒置。 */
const NOUN_BEFORE = new Set(["DET", "ADJ", "ADP", "NUM"]);
const ALL_LOWER = /^\p{Ll}+$/u;
/** 疑問の語の後ろの助動詞は倒置で、後ろの語は主語の一部（How should shared models work? / How could wishes be granted?）。 */
const INTERROGATIVE = new Set(["how", "why", "where", "when", "what", "which", "who"]);
/** 助動詞と動詞のあいだに立つ副詞。ほかの副詞（back / away）は動詞の一部かもしれない（will not back misrepresents）。 */
const BETWEEN = new Set(["not", "only", "also", "never", "always", "still", "just", "even", "already", "now", "then", "rather", "often", "ever", "soon"]);
/** 過去形が、別の動詞の原形でもある語（must lay the report / will found a company）。 */
const ALSO_PLAIN = new Set(["lay", "found", "saw", "wound", "ground", "fell", "bore"]);
/** 名詞の will の後ろに立つ be / have（its expressed will was）。助動詞の後ろには立たない。 */
const FINITE = new Set(["is", "are", "was", "were", "has"]);

const opensSentence = (tokens: readonly Token[], at: number): boolean => !tokens.slice(0, at).some((token) => /\p{L}/u.test(token.surface));

const isNotModalOfVerb = (before: Token | undefined): boolean =>
  before !== undefined && (NOUN_BEFORE.has(before.pos) || before.features?.["Poss"] === "Yes" || INTERROGATIVE.has(before.surface.toLowerCase()));

const isBetween = (token: Token): boolean => token.pos === "ADV" && (token.surface.endsWith("ly") || BETWEEN.has(token.surface.toLowerCase()));

/** 原形でない動詞の形: 原形と綴りが違い、-ing 形でなく、解析器が形から当てた語でない。 */
const isNotPlain = (token: Token | undefined): boolean =>
  token?.pos === "VERB" &&
  ALL_LOWER.test(token.surface) &&
  token.lemma !== undefined &&
  token.lemma.toLowerCase() !== token.surface &&
  !ALSO_PLAIN.has(token.surface) &&
  !FINITE.has(token.surface) &&
  token.features?.["VerbForm"] !== "Ger" &&
  token.features?.["Guess"] !== "Yes";

/** 分詞の後ろの名詞は、分詞が修飾する名詞（How will reduced oversight harm）。 */
const modifiesNoun = (verb: Token, next: Token | undefined): boolean => verb.features?.["VerbForm"] === "Part" && next?.pos === "NOUN";

/**
 * at の助動詞の後ろ（副詞を飛ばして）の、原形でない動詞の位置。無ければ undefined。
 * 文頭の助動詞は疑問文の倒置（Can sent items be recovered?）で、後ろの分詞は名詞の前の修飾語。
 */
export const modalVerbAt = (tokens: readonly Token[], at: number): number | undefined => {
  const modal = tokens[at];
  if (modal?.pos !== "AUX" || !ALL_LOWER.test(modal.surface) || opensSentence(tokens, at) || isNotModalOfVerb(tokens[at - 1])) return undefined;
  const verbAt = tokens.findIndex((token, index) => index > at && !isBetween(token));
  const verb = tokens[verbAt];
  return verb !== undefined && isNotPlain(verb) && !modifiesNoun(verb, tokens[verbAt + 1]) ? verbAt : undefined;
};
