import type { Lexicon, Token } from "../plugin.ts";

/**
 * one of / each of と複数の名詞の後ろの、複数の動詞（one of the access rules need）。動詞は one に合わせる所を、すぐ前の名詞に合わせた跡。
 * one of が主語の頭に立つ所（文頭・記号や接続詞の後ろ・if などの後ろ）だけを数える。Results of one of the tests show の主語は Results。
 */

export type PartitiveLists = {
  readonly heads: readonly (readonly string[])[];
  readonly openers: ReadonlySet<string>;
  readonly subjunctive: ReadonlySet<string>;
  /** いくつかを取り出す句（some of）。後ろの these は、一語で主語になれる。 */
  readonly shares: readonly (readonly string[])[];
  /** 数の後ろで、いくつかを取り出す語（10 of these の of）。 */
  readonly counted: ReadonlySet<string>;
};

export const partitiveListsOf = (lexicon: Lexicon | undefined): PartitiveLists => {
  const inGroup = (group: string): readonly string[] => (lexicon ?? []).filter((entry) => entry.group === group).map((entry) => entry.pattern.toLowerCase());
  const phrasesIn = (group: string): readonly (readonly string[])[] => inGroup(group).map((phrase) => phrase.split(/\s+/u));
  return {
    heads: phrasesIn("head"),
    openers: new Set(inGroup("opener")),
    subjunctive: new Set(inGroup("subjunctive")),
    shares: phrasesIn("share"),
    counted: new Set(inGroup("counted")),
  };
};

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";

/** at の語のすぐ前が、いくつかを取り出す句か（some of | those had nothing）。 */
export const followsShare = (tokens: readonly Token[], at: number, lists: PartitiveLists): boolean =>
  (tokens[at - 2]?.pos === "NUM" && lists.counted.has(lower(tokens[at - 1]))) ||
  lists.shares.some((words) => at >= words.length && words.every((word, k) => lower(tokens[at - words.length + k]) === word));

/**
 * 頭の句の前で、主語が始まれる所。副詞（only）と at least は飛ばす。and / or の後ろは、主語を並べた所かもしれない
 * （The firm and each of its partners are）。
 */
const LEAD_POS = new Set(["PUNCT"]);
const BOUND = new Set(["least", "most"]);

const leadBefore = (tokens: readonly Token[], at: number): number => {
  const before = tokens[at - 1];
  if (before?.pos === "ADV") return leadBefore(tokens, at - 1);
  return BOUND.has(lower(before)) && lower(tokens[at - 2]) === "at" ? leadBefore(tokens, at - 2) : at - 1;
};

type Lead = "clause" | "subjunctive" | undefined;

const leadOf = (tokens: readonly Token[], at: number, lists: PartitiveLists): Lead => {
  const before = tokens[leadBefore(tokens, at)];
  if (before === undefined || LEAD_POS.has(before.pos) || lists.openers.has(lower(before))) return "clause";
  return lists.subjunctive.has(lower(before)) ? "subjunctive" : undefined;
};

const isPossessive = (token: Token | undefined): boolean => token?.pos === "DET" || token?.features?.["Poss"] === "Yes";

const isPlural = (token: Token | undefined): boolean => token?.features?.["Number"] === "Plur";

/** 限定詞と複数の名詞のあいだの修飾語（the security requirement objects / the most important features）。 */
const MODIFIER_POS = new Set(["ADJ", "ADV", "NUM", "NOUN"]);
const isModifier = (token: Token): boolean =>
  (MODIFIER_POS.has(token.pos) && !isPlural(token)) || (token.pos === "VERB" && token.features?.["VerbForm"] !== undefined);

/** 複数の名詞の位置。単数と複数が同じ綴りの語（series）や、解析器が形から当てた語は数えない。 */
const pluralNounAt = (tokens: readonly Token[], from: number): number | undefined => {
  const at = tokens.findIndex((token, index) => index >= from && !isModifier(token));
  const noun = tokens[at];
  const definite = noun?.pos === "NOUN" && isPlural(noun) && noun.lemma?.toLowerCase() !== lower(noun) && noun.features?.["Guess"] !== "Yes";
  return definite && /^\p{Ll}/u.test(noun.surface) ? at : undefined;
};

const PAST_PLURAL = new Set(["are", "were"]);
/** 名詞の後ろの here / there と前置詞の語（the signatories hereto agrees）。解析器は動詞と読むが、名詞句の一部。 */
const DEICTIC_ADVERB = /^(?:here|there)(?:to|of|in|under|by|after|with|from|on|upon|at|for|unto)$/u;

/** 複数の主語にしか合わない現在の動詞（need / have / are）。原形と同じ綴りは、that の後ろでは仮定法の動詞かもしれない。 */
const isPluralVerb = (verb: Token | undefined, lead: Lead): boolean => {
  if (verb?.pos !== "VERB" || verb.features?.["VerbForm"] !== undefined || !/^\p{Ll}+$/u.test(verb.surface)) return false;
  if (PAST_PLURAL.has(verb.surface)) return true;
  if (DEICTIC_ADVERB.test(verb.surface)) return false;
  return lead === "clause" && verb.lemma === verb.surface && verb.surface !== "be";
};

const headAt = (tokens: readonly Token[], at: number, lists: PartitiveLists): number =>
  lists.heads.find((words) => words.every((word, k) => lower(tokens[at + k]) === word))?.length ?? 0;

/** at から始まる one of + 限定詞 + 複数の名詞 + 複数の動詞の、動詞の位置。無ければ undefined。 */
export const partitiveVerbAt = (tokens: readonly Token[], at: number, lists: PartitiveLists): number | undefined => {
  const length = headAt(tokens, at, lists);
  if (length === 0 || !isPossessive(tokens[at + length])) return undefined;
  const lead = leadOf(tokens, at, lists);
  const nounAt = lead === undefined ? undefined : pluralNounAt(tokens, at + length + 1);
  if (nounAt === undefined) return undefined;
  return isPluralVerb(tokens[nounAt + 1], lead) ? nounAt + 1 : undefined;
};
