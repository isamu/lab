import type { Token } from "../plugin.ts";

/**
 * however を読点で挟んでつないだ二つの文（The team need not use the logos, however, any logo … must be approved）。
 * 前の文の句点を読点に書き換えた跡。前も後ろも主語と述語のそろった文で、前は文頭から読点の無い一つの節のときだけ数える。
 */

/** 前の節の頭に立てる品詞。副詞や前置詞から始まる節（When … / In practice）は、主節の前置き。 */
const SUBJECT_START = new Set(["DET", "PRON", "NOUN", "PROPN", "ADJ", "NUM"]);
/** 後ろの節の主語の頭。 */
const CLAUSE_START = new Set(["DET", "PRON"]);
/** 後ろの節で、述語の前に立てば別の節を開く語（the risk that prices could rise）。 */
const SUBORDINATE = new Set(["that", "which", "who", "whom", "whose", "if", "when", "where", "whether"]);

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";

/** 述語になる動詞。to の後ろの原形（to teach）は数えない。 */
const isPredicate = (tokens: readonly Token[], at: number): boolean => {
  const token = tokens[at];
  if (token?.pos === "AUX") return true;
  return token?.pos === "VERB" && token.features?.["VerbForm"] === undefined && lower(tokens[at - 1]) !== "to";
};

const hasFinite = (tokens: readonly Token[], from: number, to: number): boolean => tokens.slice(from, to).some((_, k) => isPredicate(tokens, from + k));

/** 後ろの節: 主語の頭から次の読点か文末までに、別の節を開く語より先に述語がある。 */
const opensClause = (tokens: readonly Token[], from: number): boolean => {
  if (!CLAUSE_START.has(tokens[from]?.pos ?? "") || SUBORDINATE.has(lower(tokens[from]))) return false;
  const end = tokens.findIndex((token, index) => index > from && (token.surface === "," || SUBORDINATE.has(lower(token))));
  return hasFinite(tokens, from + 1, end === -1 ? tokens.length : end);
};

/** at の however が、読点に挟まれて二つの文をつないでいれば true。 */
export const howeverSpliceAt = (tokens: readonly Token[], at: number): boolean => {
  if (lower(tokens[at]) !== "however" || tokens[at - 1]?.surface !== "," || tokens[at + 1]?.surface !== ",") return false;
  const left = tokens.slice(0, at - 1);
  if (!SUBJECT_START.has(left[0]?.pos ?? "") || left.some((token) => token.surface === ",") || !hasFinite(tokens, 1, at - 1)) return false;
  return opensClause(tokens, at + 2);
};
