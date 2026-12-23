import type { Lexicon, Token } from "../plugin.ts";

/**
 * the を落とした決まった句（in absence of a patch → in the absence of a patch）。句の後ろに限定詞があるときだけ数える。
 * 限定詞の無い名詞（in absence of mind）は、別の言い回しかもしれない。
 */

export type ArticlePhrase = { readonly words: readonly string[]; readonly meant: string };

export const articlePhrasesOf = (lexicon: Lexicon | undefined): readonly ArticlePhrase[] =>
  (lexicon ?? []).flatMap((entry) => (entry.rewrite === undefined ? [] : [{ words: entry.pattern.toLowerCase().split(/\s+/u), meant: entry.rewrite }]));

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";

const isDeterminer = (token: Token | undefined): boolean => token?.pos === "DET" || token?.features?.["Poss"] === "Yes";

/** at から始まる句と、その後ろの限定詞。句の最後の語の位置と、意図した句。無ければ undefined。 */
export const articlePhraseAt = (tokens: readonly Token[], at: number, phrases: readonly ArticlePhrase[]): { last: number; meant: string } | undefined => {
  const phrase = phrases.find((candidate) => candidate.words.every((word, k) => lower(tokens[at + k]) === word));
  if (phrase === undefined || !isDeterminer(tokens[at + phrase.words.length])) return undefined;
  return { last: at + phrase.words.length - 1, meant: phrase.meant };
};
