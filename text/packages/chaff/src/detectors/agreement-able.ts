import type { Token } from "../plugin.ts";

/**
 * be able の後ろの、to の無い動詞（are able identify / be able plan）。to を書き落とした跡。
 * 解析器は to の無い動詞の原形を名詞と読むことがある（plan）ので、動詞にもなる単数の名詞も数える。
 */

const ALL_LOWER = /^\p{Ll}+$/u;

const isPlainVerb = (token: Token): boolean => token.pos === "VERB" && token.features?.["VerbForm"] === undefined && token.lemma === token.surface;

const isVerbLikeNoun = (token: Token): boolean => token.pos === "NOUN" && token.features?.["AlsoVerb"] === "Yes" && token.features["Number"] !== "Plur";

const isBareVerb = (token: Token | undefined): boolean =>
  token !== undefined && ALL_LOWER.test(token.surface) && token.features?.["Guess"] !== "Yes" && (isPlainVerb(token) || isVerbLikeNoun(token));

/** at の able が be の後ろにあり、すぐ後ろに to の無い動詞があれば、be の位置。無ければ undefined。 */
export const ableWithoutToAt = (tokens: readonly Token[], at: number): number | undefined => {
  const [be, able] = [tokens[at - 1], tokens[at]];
  if (able?.surface !== "able" || be?.pos !== "VERB" || be.lemma !== "be") return undefined;
  return isBareVerb(tokens[at + 1]) ? at - 1 : undefined;
};
