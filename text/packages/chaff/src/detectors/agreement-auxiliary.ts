import type { Lexicon, Token } from "../plugin.ts";

/**
 * have / did / to の後ろの、形を誤った不規則動詞（had went / did went / to went）。語は語彙表 auxiliary-verb-form と
 * auxiliary-context が言う。法の助動詞の後ろ（will sent）は agreement-modal が言う。
 * 助動詞の前に節を開く主語が無ければ読まない: 主語の無い助動詞は倒置か省略（Had I known、everyone who did went）、
 * 名詞の後ろの主語は目的語の抜けた節（everything I had went）で、そこの had は本動詞。
 */

type AuxiliaryKind = "do" | "have" | "to";

export type AuxiliaryLists = {
  /** 過去形と、do / to の後ろで書く原形（went → go）。 */
  readonly past: ReadonlyMap<string, string>;
  /** 過去形と過去分詞が違う動詞の過去形と、have の後ろで書く過去分詞（went → gone）。 */
  readonly participle: ReadonlyMap<string, string>;
  /** auxiliary-context の組（modal / do / have / to / be / adverb / subject / boundary）ごとの語。 */
  readonly words: ReadonlyMap<string, ReadonlySet<string>>;
};

/** first は言う語の始まり（短い形の助動詞 've なら、それが付く主語）。verb は直す語。 */
export type AuxiliaryForm = {
  readonly variant: "perfect" | "auxiliary";
  readonly first: Token;
  readonly last: Token;
  readonly verb: string;
};

const KINDS: readonly AuxiliaryKind[] = ["do", "have", "to"];
/** 助動詞と動詞のあいだに立ってよい副詞の数（had never went、didn't really took）。 */
const MAX_ADVERBS = 2;
/** 主語の前に立てば、そこで節が始まる記号。 */
const OPENING_MARKS: ReadonlySet<string> = new Set([",", ";", ":", "(", "—", "–"]);
const NOUN_HEAD: ReadonlySet<string> = new Set(["NOUN", "PROPN"]);
const NOUN_PHRASE: ReadonlySet<string> = new Set(["NOUN", "PROPN", "ADJ", "NUM"]);
/** to の前に立てば、to が不定詞の印になる品詞（decided to、able to）。名詞や代名詞の後ろの to は前置詞。 */
const GOVERNS_TO: ReadonlySet<string> = new Set(["VERB", "AUX", "ADJ"]);
const POSSESSIVE_MARK = /^['’]s?$/u;
const JOINED = /[\p{L}\p{N}-]/u;
/** 前の語に付いて書く短い形（we've）。 */
const CLITIC = /^['’]/u;
const AUXILIARY_CHAIN = ["adverb", "modal", "have", "do"];
const COORDINATORS: ReadonlySet<string> = new Set(["and", "but", "or"]);
const GOVERNOR_CHAIN = [...AUXILIARY_CHAIN, "be"];

const lower = (token: Token): string => token.surface.toLowerCase();

const isLowerCase = (token: Token): boolean => token.surface === lower(token);

const inGroup = (lists: AuxiliaryLists, group: string, token: Token | undefined): boolean =>
  token !== undefined && (lists.words.get(group)?.has(lower(token)) ?? false);

const kindOf = (lists: AuxiliaryLists, token: Token | undefined): AuxiliaryKind | undefined =>
  token !== undefined && isLowerCase(token) ? KINDS.find((kind) => inGroup(lists, kind, token)) : undefined;

/** 助動詞の後ろの、副詞を越えた最初の語の位置。 */
const verbAfter = (tokens: readonly Token[], at: number, lists: AuxiliaryLists): number => {
  const adverbs = tokens.slice(at + 1, at + 1 + MAX_ADVERBS).findIndex((token) => !inGroup(lists, "adverb", token));
  return adverbs === -1 ? at + 1 + MAX_ADVERBS : at + 1 + adverbs;
};

/** 動詞の形を直す語。to の後ろは、過去分詞と形の違う過去形だけ（to sent items の sent は形容詞）。 */
const rewriteOf = (kind: AuxiliaryKind, verb: Token, lists: AuxiliaryLists): string | undefined => {
  if (!isLowerCase(verb)) return undefined;
  const form = lower(verb);
  if (kind === "have") return lists.participle.get(form);
  if (kind === "to" && !lists.participle.has(form)) return undefined;
  return lists.past.get(form);
};

const isPossessivePronoun = (token: Token): boolean => token.pos === "PRON" && token.features?.["Poss"] === "Yes";

const isNounPhraseWord = (token: Token | undefined): boolean =>
  token !== undefined && (NOUN_PHRASE.has(token.pos) || (token.pos === "PART" && POSSESSIVE_MARK.test(token.surface)));

/** 名詞句の主語（the new team、Acme's staff）の始まりの位置。頭が名詞でなければ undefined。 */
const nounPhraseStart = (tokens: readonly Token[], head: number): number | undefined => {
  if (!NOUN_HEAD.has(tokens[head]?.pos ?? "")) return undefined;
  const words = tokens
    .slice(0, head)
    .reverse()
    .findIndex((token) => !isNounPhraseWord(token));
  const start = words === -1 ? 0 : head - words;
  const opener = tokens[start - 1];
  const opensWithDeterminer = opener !== undefined && (opener.pos === "DET" || isPossessivePronoun(opener));
  return opensWithDeterminer ? start - 1 : start;
};

const subjectStart = (tokens: readonly Token[], at: number, lists: AuxiliaryLists): number | undefined =>
  inGroup(lists, "subject", tokens[at]) ? at : nounPhraseStart(tokens, at);

/** that が節を開くのは、動詞の後ろと、それを並べる and / but / or の後ろ（indicated that …, and that）。名詞の後ろの that は目的語の抜けた節（the money that he had went）。 */
const isComplementThat = (tokens: readonly Token[], at: number): boolean => {
  const before = tokens[at - 1];
  return tokens[at]?.surface === "that" && (before?.pos === "VERB" || COORDINATORS.has(before?.surface ?? ""));
};

/** 主語の前で節が始まるか: 文の頭、開きの記号、節を開く接続の語、動詞の後ろの that。 */
const opensClause = (tokens: readonly Token[], start: number, lists: AuxiliaryLists): boolean => {
  const previous = tokens[start - 1];
  return previous === undefined || OPENING_MARKS.has(previous.surface) || inGroup(lists, "boundary", previous) || isComplementThat(tokens, start - 1);
};

/** at から前へ、助動詞と副詞の列（would have、will soon）を越えた位置。 */
const beforeChain = (tokens: readonly Token[], at: number, lists: AuxiliaryLists, chain: readonly string[]): number => {
  const skipped = tokens
    .slice(0, at + 1)
    .reverse()
    .findIndex((token) => !chain.some((group) => inGroup(lists, group, token)));
  return skipped === -1 ? -1 : at - skipped;
};

/** at の語（助動詞、または to を取る語）の前に、節を開く主語があるか。 */
const hasOpeningSubject = (tokens: readonly Token[], at: number, lists: AuxiliaryLists, chain: readonly string[]): boolean => {
  const head = beforeChain(tokens, at - 1, lists, chain);
  const start = head < 0 ? undefined : subjectStart(tokens, head, lists);
  return start !== undefined && opensClause(tokens, start, lists);
};

/** to の前の語が to を取り、その語に節を開く主語があるか（we decided to、I was able to）。 */
const governsTo = (tokens: readonly Token[], to: number, lists: AuxiliaryLists): boolean => {
  const governor = tokens[to - 1];
  return governor !== undefined && GOVERNS_TO.has(governor.pos) && isLowerCase(governor) && hasOpeningSubject(tokens, to - 1, lists, GOVERNOR_CHAIN);
};

/** 語の一部か（re-took）。短い形の助動詞は前の語に付いて書くので、前は見ない。 */
const isPartOfLongerWord = (source: string, auxiliary: Token, verb: Token): boolean =>
  (!CLITIC.test(auxiliary.surface) && JOINED.test(source.charAt(auxiliary.span.start - 1))) || JOINED.test(source.charAt(verb.span.end));

const firstOf = (tokens: readonly Token[], at: number, auxiliary: Token): Token => (CLITIC.test(auxiliary.surface) ? (tokens[at - 1] ?? auxiliary) : auxiliary);

export const auxiliaryFormAt = (source: string, tokens: readonly Token[], at: number, lists: AuxiliaryLists): AuxiliaryForm | undefined => {
  const auxiliary = tokens[at];
  const kind = kindOf(lists, auxiliary);
  if (auxiliary === undefined || kind === undefined) return undefined;
  const verb = tokens[verbAfter(tokens, at, lists)];
  const rewrite = verb === undefined ? undefined : rewriteOf(kind, verb, lists);
  if (verb === undefined || rewrite === undefined || isPartOfLongerWord(source, auxiliary, verb)) return undefined;
  const opens = kind === "to" ? governsTo(tokens, at, lists) : hasOpeningSubject(tokens, at, lists, AUXILIARY_CHAIN);
  if (!opens) return undefined;
  return { variant: kind === "have" ? "perfect" : "auxiliary", first: firstOf(tokens, at, auxiliary), last: verb, verb: rewrite };
};

const groupsOf = (lexicon: Lexicon): ReadonlyMap<string, ReadonlySet<string>> =>
  lexicon.reduce((groups, entry) => {
    const group = entry.group ?? "";
    groups.set(group, new Set([...(groups.get(group) ?? []), entry.pattern.toLowerCase()]));
    return groups;
  }, new Map<string, Set<string>>());

const rewritesIn = (lexicon: Lexicon, group: string): ReadonlyMap<string, string> =>
  new Map(
    lexicon.flatMap((entry): [string, string][] =>
      entry.group === group && entry.rewrite !== undefined ? [[entry.pattern.toLowerCase(), entry.rewrite]] : [],
    ),
  );

export const auxiliaryListsOf = (forms: Lexicon | undefined, context: Lexicon | undefined): AuxiliaryLists => ({
  past: rewritesIn(forms ?? [], "past"),
  participle: rewritesIn(forms ?? [], "participle"),
  words: groupsOf(context ?? []),
});
