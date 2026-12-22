import type { Lexicon, Token } from "../plugin.ts";

/**
 * 数を数える語と数の語の後ろの、限定詞の無い名詞の前の of（a few million of CI/CD jobs）。of は the や代名詞の前にだけ立つ
 * （a few million of the jobs / a thousand of them）。
 */

export type QuantityLists = { readonly scale: ReadonlySet<string>; readonly count: ReadonlySet<string>; readonly rate: ReadonlySet<string> };

export const quantityListsOf = (lexicon: Lexicon | undefined): QuantityLists => {
  const inGroup = (group: string): ReadonlySet<string> =>
    new Set((lexicon ?? []).filter((entry) => entry.group === group).map((entry) => entry.pattern.toLowerCase()));
  return { scale: inGroup("scale"), count: inGroup("count"), rate: inGroup("rate") };
};

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";

const counts = (token: Token | undefined, lists: QuantityLists): boolean => token !== undefined && (token.pos === "NUM" || lists.count.has(lower(token)));

/** 数の語の前の、数を数える語の始まり（a few million の a）。 */
const countStart = (tokens: readonly Token[], at: number, lists: QuantityLists): number =>
  counts(tokens[at - 1], lists) ? countStart(tokens, at - 1, lists) : at;

/** of の後ろの、限定詞の無い名詞句の頭。所有の印が続く名前（Apple's customers）は限定詞。 */
const BARE_HEAD = new Set(["NOUN", "PROPN", "ADJ"]);
const isBareHead = (head: Token | undefined, next: Token | undefined): boolean =>
  head !== undefined && BARE_HEAD.has(head.pos) && !(next?.pos === "PART" && /^['’]/u.test(next.surface));

/** at の数の語から始まる slip の、最初と最後（of）の位置。無ければ undefined。 */
export const quantityOfAt = (tokens: readonly Token[], at: number, lists: QuantityLists): { first: number; last: number } | undefined => {
  if (!lists.scale.has(tokens[at]?.surface ?? "") || lower(tokens[at + 1]) !== "of") return undefined;
  const first = countStart(tokens, at, lists);
  // An amount of money takes "of" before a mass noun ($3 billion of damage).
  if (first === at || lists.rate.has(lower(tokens[first - 1])) || tokens[first - 1]?.pos === "SYM") return undefined;
  return isBareHead(tokens[at + 2], tokens[at + 3]) ? { first, last: at + 1 } : undefined;
};
