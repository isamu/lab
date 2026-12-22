import type { Lexicon, Token } from "../plugin.ts";

/**
 * 節の頭の複数の名詞を主語にした、三人称単数の動詞（Graduation criteria is in place / if the circumstances of the sale meets）。
 * 主語は文頭か、記号や if などの後ろから始まり、限定詞と修飾語と複数の名詞でできる（限定詞の無い主語は criteria などだけ）。
 * 名詞と動詞のあいだには、ダッシュで挟んだ挿入か、of と単数の名詞の句が一つだけ立てる。
 */

export type SubjectLists = {
  /** 主語が始まれる語（if / when）。 */
  readonly openers: ReadonlySet<string>;
  /** 単数を数える限定詞（this / each）と疑問の限定詞（what / which）。主語の数を単数と言っているか、倒置の疑問文。 */
  readonly singular: ReadonlySet<string>;
  /** 数の形容詞（few / several）。数えた量（Two weeks is enough）は一まとまりとして単数で受ける。 */
  readonly count: ReadonlySet<string>;
  /** 単数と複数が同じ綴りの名詞（series / data）。 */
  readonly invariant: ReadonlySet<string>;
  /** その中でも、動詞は複数で受ける名詞（criteria）。限定詞が無くても主語と読む。 */
  readonly pluralVerb: ReadonlySet<string>;
  /** 量や期間を言う複数の名詞（lots / years / kinds）。of の後ろの名詞に動詞を合わせる（Years of experience is required）。 */
  readonly quantity: ReadonlySet<string>;
};

type BaseLists = Pick<SubjectLists, "openers" | "singular" | "count" | "invariant">;

export const subjectListsOf = (lexicon: Lexicon | undefined, base: BaseLists): SubjectLists => {
  const inGroup = (group: string): ReadonlySet<string> =>
    new Set((lexicon ?? []).filter((entry) => entry.group === group).map((entry) => entry.pattern.toLowerCase()));
  return { ...base, singular: new Set([...base.singular, ...inGroup("singular")]), pluralVerb: inGroup("plural-verb"), quantity: inGroup("quantity") };
};

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";
const isPlural = (token: Token | undefined): boolean => token?.features?.["Number"] === "Plur";
const ALL_LOWER = /^\p{Ll}+$/u;
const UPPER_START = /^\p{Lu}/u;
/** 記号だけの語（. / ; / 箇条書きの [ ] や (R) の括弧）。解析器は PUNCT とも X とも読む。 */
const WORD_CHARACTER = /[\p{L}\p{N}]/u;
/** 主語の始まりにならない記号。閉じる引用符の後ろは、名詞句の続き（the “risk” the rule targets becomes）。 */
const NOT_CLAUSE_START = new Set([",", "”", "’", '"', "'"]);
/** -ics の分野の名前（statistics / economics）は、一つの分野として単数で受ける。 */
const FIELD = /ics$/u;

/**
 * 主語が始まれる所。文頭は大文字の語だけ（行で折り返した文の途中は、解析器が文頭と読むことがある）。読点の後ろは、形容詞を並べた
 * 途中かもしれない（Setting clear, measurable targets allows）。
 */
const startsClause = (tokens: readonly Token[], at: number, lists: SubjectLists): boolean => {
  const before = tokens[at - 1];
  if (before === undefined) return UPPER_START.test(tokens[at]?.surface ?? "");
  return (!WORD_CHARACTER.test(before.surface) && !NOT_CLAUSE_START.has(before.surface)) || lists.openers.has(lower(before));
};

const isDeterminer = (token: Token | undefined): boolean => token?.pos === "DET" || token?.features?.["Poss"] === "Yes";

const MODIFIER_POS = new Set(["ADJ", "NOUN", "PROPN"]);
const isModifier = (token: Token, lists: SubjectLists): boolean =>
  !lists.count.has(lower(token)) && ((MODIFIER_POS.has(token.pos) && !isPlural(token)) || (token.pos === "VERB" && token.features?.["VerbForm"] !== undefined));

/** from から修飾語を飛ばした位置。 */
const afterModifiers = (tokens: readonly Token[], from: number, lists: SubjectLists): number => {
  const end = tokens.findIndex((token, index) => index >= from && !isModifier(token, lists));
  return end === -1 ? tokens.length : end;
};

/** 数がはっきり複数と決まる名詞。 */
const isPluralHead = (noun: Token | undefined, lists: SubjectLists): noun is Token => {
  if (noun?.pos !== "NOUN" || !isPlural(noun) || !ALL_LOWER.test(noun.surface) || noun.features?.["Guess"] === "Yes") return false;
  const word = noun.surface;
  if (noun.lemma?.toLowerCase() === word || FIELD.test(word) || lists.quantity.has(word)) return false;
  return !lists.invariant.has(word) || lists.pluralVerb.has(word);
};

const SINGULAR_FINITE = new Set(["is", "was", "has", "does"]);
const THIRD_SINGULAR = /^\p{Ll}+s$/u;

/** is / was / has / does か三人称単数の現在形。-s の語は、名詞にも読めるか後ろに動詞が続けば（the sales leads are）名詞かもしれない。 */
const isFiniteVerb = (verb: Token | undefined): verb is Token =>
  verb?.pos === "VERB" && verb.features?.["VerbForm"] === undefined && verb.features?.["Guess"] !== "Yes";

const mayBeNoun = (verb: Token, next: Token | undefined): boolean => verb.features?.["AlsoNoun"] === "Yes" || next?.pos === "VERB" || next?.pos === "AUX";

const isSingularVerb = (verb: Token | undefined, next: Token | undefined): boolean => {
  if (!isFiniteVerb(verb)) return false;
  if (SINGULAR_FINITE.has(verb.surface)) return true;
  return !mayBeNoun(verb, next) && THIRD_SINGULAR.test(verb.surface) && verb.lemma?.toLowerCase() !== verb.surface;
};

/** 括弧の挿入は数えない。略語の括弧（final purchases (PDFP) has）は、略語を単数の名前として受けることがある。 */
const ASIDE_CLOSE: Readonly<Record<string, string>> = { "—": "—", "–": "–" };
const ASIDE_LENGTH = 12;

/** 名詞の後ろの、ダッシュで挟んだ挿入の後ろの位置。無ければ at のまま。 */
const afterAside = (tokens: readonly Token[], at: number): number => {
  const close = ASIDE_CLOSE[tokens[at]?.surface ?? ""];
  if (close === undefined) return at;
  const end = tokens.findIndex((token, index) => index > at && index <= at + ASIDE_LENGTH && token.surface === close);
  return end === -1 ? at : end + 1;
};

/**
 * 名詞の後ろの of と、形容詞と単数の名詞一つの句の後ろの位置。無ければ at のまま。名前（Terms of Use）は句と読まない。
 * 名詞を重ねた句（the terms of trade index）は、後ろの名詞が主語の頭かもしれない。
 */
const afterOfPhrase = (tokens: readonly Token[], at: number): number => {
  if (lower(tokens[at]) !== "of") return at;
  const from = isDeterminer(tokens[at + 1]) && !isPlural(tokens[at + 1]) ? at + 2 : at + 1;
  const nounAt = tokens.findIndex((token, index) => index >= from && token.pos !== "ADJ");
  const noun = tokens[nounAt];
  return noun?.pos === "NOUN" && ALL_LOWER.test(noun.surface) && !isPlural(noun) ? nounAt + 1 : at;
};

/** at から始まる複数の主語の後ろの、単数の動詞の位置。無ければ undefined。 */
export const pluralSubjectVerbAt = (tokens: readonly Token[], at: number, lists: SubjectLists): number | undefined => {
  if (!startsClause(tokens, at, lists) || lists.singular.has(lower(tokens[at]))) return undefined;
  const determined = isDeterminer(tokens[at]);
  const headAt = afterModifiers(tokens, determined ? at + 1 : at, lists);
  const head = tokens[headAt];
  if (!isPluralHead(head, lists) || !(determined || lists.pluralVerb.has(head.surface))) return undefined;
  const aside = afterAside(tokens, headAt + 1);
  const verbAt = aside === headAt + 1 ? afterOfPhrase(tokens, headAt + 1) : aside;
  return isSingularVerb(tokens[verbAt], tokens[verbAt + 1]) ? verbAt : undefined;
};
