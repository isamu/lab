import type { Detector, Finding, Lexicon, ProseDocument, Sentence, Token } from "../plugin.ts";
import { isPartOfAddress } from "./address-word.ts";
import { isPartOfLongerWord } from "./doubled-word.ts";
import { ableWithoutToAt } from "./agreement-able.ts";
import { followsShare, partitiveListsOf, partitiveVerbAt, type PartitiveLists } from "./agreement-partitive.ts";
import { beforeCounted, COMPOUND_TOKENS, compoundLengthAt, numberCompoundAt } from "./agreement-compound.ts";
import { modalVerbAt } from "./agreement-modal.ts";
import { auxiliaryFormAt, auxiliaryListsOf, type AuxiliaryLists } from "./agreement-auxiliary.ts";
import { quantityListsOf, quantityOfAt, type QuantityLists } from "./agreement-quantity.ts";
import { pluralSubjectVerbAt, subjectListsOf, type SubjectLists } from "./agreement-subject.ts";
import { laterThanListsOf, type LaterThanLists } from "./agreement-later-than.ts";
import { asideListsOf, type AsideLists } from "./agreement-aside.ts";
import { articlePhrasesOf, type ArticlePhrase } from "./agreement-article.ts";
import { joinedBySpace, slipOf, type Slip, type SlipFinder } from "./agreement-slip-shape.ts";
import { phraseSlipFinders } from "./agreement-slip-phrase.ts";

/**
 * 語の形が合っていない（a significant changes / one of the most important feature / Your can check）。
 * 書き換えで片方の語だけ直した跡。解析器の読みが一通りに決まる形だけを数える。語はすべてアダプタの語彙表から来る。
 */

export type AgreementLists = {
  /** 一つを数える限定詞（a / each）。 */
  readonly singular: Lexicon;
  /** 複数を数える限定詞と句（these / one of the）。 */
  readonly plural: Lexicon;
  /** 単数と複数が同じ綴りの名詞（series / data）。 */
  readonly invariant: ReadonlySet<string>;
  /** 複数の形で始まり、一つを数える決まった句（thumbs up）。 */
  readonly singularPhrase?: Lexicon;
  /** 単数の限定詞で複数を数える形容詞（a few days）。 */
  readonly count: ReadonlySet<string>;
  /** 名詞の前にしか立たない所有の語（your / their）。 */
  readonly possessive: ReadonlySet<string>;
  /** 名詞にならない be / have の形（is / has）。 */
  readonly finite: ReadonlySet<string>;
  /** 単数で書く所を複数で書いた句（ones of the most）。 */
  readonly misnumbered: Lexicon;
  /** 冠詞の後ろに立たない限定詞（some / the）。 */
  readonly afterArticle: ReadonlySet<string>;
  /** 名詞句を目的語に取る前置詞（on / of）。この後ろの this / these は主語にならない。 */
  readonly prepositions?: ReadonlySet<string>;
  /** homophone-slip が言う組（their are）。その規則が正しい語まで言うので、ここでは数えない。 */
  readonly homophones?: ReadonlySet<string>;
  /** 動詞の所に書いた、綴りの違う派生名詞と、意図した動詞（photography → photograph）。 */
  readonly nounForVerb?: ReadonlyMap<string, string>;
  /** one of / each of と、それが主語の頭に立つ所（one of the access rules need）。 */
  readonly partitive?: PartitiveLists;
  /** have / did / to の後ろの不規則動詞の形（had went / did went）。 */
  readonly auxiliary?: AuxiliaryLists;
  /** 数の語と、その後ろに of を取らない数え方（a few million of jobs）。 */
  readonly quantity?: QuantityLists;
  /** 節の頭の複数の主語と、それに続く単数の動詞（Graduation criteria is）。 */
  readonly subject?: SubjectLists;
  /** no later than と期間の後ろの of（no later than 30 days of the start date）。 */
  readonly laterThan?: LaterThanLists;
  /** the を落とした決まった句と、the のある形（in absence of → in the absence of）。 */
  readonly article?: readonly ArticlePhrase[];
  /** 例を開く語と、その後ろの動詞（Some projects, such as Helm have begun）。 */
  readonly aside?: AsideLists;
};

const UPPER_START = /^\p{Lu}/u;
const LETTER = /\p{L}/u;
const LOWER = /\p{Ll}/u;
/** 名詞句を閉じる記号。読点・括弧の始まり・ハイフンは、名詞を重ねた語（a sales, marketing and support team）の途中にも立つ。 */
const CLOSING_MARK = new Set([".", ";", ":", "?", "!", ")"]);
/**
 * 名詞の後ろに来れば、名詞句はそこで終わっている品詞。名詞・形容詞・接続詞・所有の印は、名詞を重ねた語の途中。
 * 動詞は、名詞にならない be / have の形（is / has）だけ。解析器は複数の名詞の後ろの名詞を動詞と読む（a sales team の team が VBP）。
 */
const PHRASE_END = new Set(["AUX", "ADP", "SCONJ", "PRON", "DET", "ADV"]);
const PREDICATE_TAIL = new Set(["DET", "ADJ", "PRON", "NUM"]);
/** 所有の印（'s / '）。不変化詞のうち、これだけが名詞を重ねた語の途中（a children's book）。to や not は名詞句の外。 */
const POSSESSIVE_MARK = /^['’]/u;

const lower = (token: Token): string => token.surface.toLowerCase();

const isParticiple = (token: Token): boolean => token.features?.["VerbForm"] === "Part" || token.features?.["VerbForm"] === "Ger";

const isArticle = (token: Token): boolean => token.features?.["PronType"] === "Art";

const isPlural = (token: Token): boolean => token.features?.["Number"] === "Plur";

/** 名詞の後ろの語で、名詞句が終わるか。分詞（a data driven approach）も名詞を重ねた語の途中。 */
export const endsNounPhrase = (next: Token | undefined, finite: ReadonlySet<string>): boolean => {
  if (next === undefined || finite.has(lower(next))) return true;
  if (next.pos === "PART") return !POSSESSIVE_MARK.test(next.surface);
  return next.pos === "PUNCT" ? CLOSING_MARK.has(next.surface) : PHRASE_END.has(next.pos);
};

const wordsOf = (entry: Lexicon[number]): readonly string[] =>
  entry.tokens === undefined ? entry.pattern.toLowerCase().split(/\s+/u) : entry.tokens.map((token) => token.surface.toLowerCase());

/** tokens の at 語目から始まる語彙表の句の長さ。無ければ 0。 */
const phraseAt = (tokens: readonly Token[], at: number, phrases: Lexicon): number => {
  const matched = phrases.map(wordsOf).find((words) => words.every((word, k) => tokens[at + k]?.surface.toLowerCase() === word));
  return matched?.length ?? 0;
};

const opensSentence = (tokens: readonly Token[], at: number): boolean => !tokens.slice(0, at).some((token) => LETTER.test(token.surface));

/** 文の途中の大文字の限定詞は、名前の一部（Plan A users）。 */
const isNamePart = (tokens: readonly Token[], at: number): boolean => UPPER_START.test(tokens[at]?.surface ?? "") && !opensSentence(tokens, at);

const isModifier = (token: Token): boolean => token.pos === "ADJ" || token.pos === "ADV" || (token.pos === "VERB" && isParticiple(token));

/** 活用した動詞の形（flagged）。限定詞が主語になれない所では、名詞の前の分詞としか読めない。 */
const isInflectedVerb = (token: Token): boolean => token.pos === "VERB" && token.lemma !== undefined && token.lemma.toLowerCase() !== lower(token);

/**
 * 限定詞の後ろの修飾語。数の形容詞（a few days）が挟まれば、単数の限定詞でも複数を数えるので undefined。
 * bound は限定詞が前置詞の目的語の頭にあること。そこでは活用した動詞の形も修飾語（on these flagged post）。
 */
const modifiersAfter = (tokens: readonly Token[], from: number, count: ReadonlySet<string>, bound: boolean): readonly Token[] | undefined => {
  const end = tokens.findIndex((token, index) => index >= from && !isModifier(token) && !(bound && isInflectedVerb(token)));
  const modifiers = tokens.slice(from, end === -1 ? tokens.length : end);
  return modifiers.some((token) => count.has(lower(token))) ? undefined : modifiers;
};

const isGuessed = (token: Token): boolean => token.features?.["Guess"] === "Yes";

/** 単数と複数が同じ綴りの語、複数と付いても原形が同じ語（lens）、解析器が形から当てた語（stimuli）は、どちらの数とも決まらない。 */
const hasOneNumber = (noun: Token, invariant: ReadonlySet<string>): boolean =>
  !invariant.has(lower(noun)) && !isGuessed(noun) && !(isPlural(noun) && noun.lemma?.toLowerCase() === lower(noun));

const isCommonNoun = (token: Token | undefined): token is Token => token?.pos === "NOUN" && !UPPER_START.test(token.surface);

type Determiner = { readonly head: Token; readonly length: number; readonly plural: boolean };

const determinerAt = (tokens: readonly Token[], at: number, lists: AgreementLists): Determiner | undefined => {
  const head = tokens[at];
  const plural = phraseAt(tokens, at, lists.plural);
  const singular = phraseAt(tokens, at, lists.singular);
  if (head === undefined || plural + singular === 0) return undefined;
  return plural > 0 ? { head, length: plural, plural: true } : { head, length: singular, plural: false };
};

/**
 * 冠詞と句でない限定詞（this / these）は代名詞にもなる。This results in a loss の results は動詞なので、
 * 形容詞を挟んだ名詞（this new rules）だけを数える。
 */
const standsAlone = (determiner: Determiner): boolean => determiner.length === 1 && !isArticle(determiner.head);

const readsAsDeterminer = (determiner: Determiner, modifiers: readonly Token[], bound: boolean): boolean =>
  !standsAlone(determiner) || (bound && modifiers.length > 0) || modifiers.some((token) => token.pos === "ADJ");

/** 限定詞が前置詞のすぐ後ろにあるか（on these）。前置詞の目的語の頭は主語にならないので、後ろの語は動詞ではない。 */
const followsPreposition = (tokens: readonly Token[], at: number, prepositions: ReadonlySet<string> | undefined): boolean => {
  const before = tokens[at - 1];
  return before !== undefined && (prepositions?.has(lower(before)) ?? false);
};

const mayBeNoun = (token: Token): boolean => token.features?.["AlsoNoun"] === "Yes" || isGuessed(token);

/**
 * 名詞が動詞にも読め（works）、その前に名詞句の頭になれる語があれば、限定詞と名詞ではなく主語と動詞かもしれない。
 * an individual works（individual は名詞にもなる）/ Those responsible report to the board（those は代名詞にもなる）。
 * 後ろが is / has なら、名詞は動詞ではない（these key result is）。後ろが to なら、解析器が動詞と知らない語も動詞かもしれない
 * （every key maps to an array の maps）。
 */
const mayBeVerb = (
  determiner: Determiner,
  modifiers: readonly Token[],
  noun: Token,
  next: Token | undefined,
  finite: ReadonlySet<string>,
  bound: boolean,
): boolean =>
  (noun.features?.["AlsoVerb"] === "Yes" || next?.pos === "PART") &&
  !(next !== undefined && finite.has(lower(next))) &&
  ((standsAlone(determiner) && !bound) || modifiers.some(mayBeNoun));

/** 冠詞は名詞句の頭に立つ。形容詞や数の後ろの a は、記号の名前（the eight 3-hourly a indices）。 */
const AFTER_MODIFIER = new Set(["ADJ", "NUM"]);

const isLetterName = (tokens: readonly Token[], at: number, determiner: Determiner): boolean =>
  isArticle(determiner.head) && determiner.head.surface.length === 1 && AFTER_MODIFIER.has(tokens[at - 1]?.pos ?? "");

/** 数の複合の修飾語（3-phase）の中は詰めて書き、ほかの語のあいだは空白。 */
const isSpacedPhrase = (source: string, tokens: readonly Token[], at: number, opened: number, nounAt: number): boolean => {
  const compound = numberCompoundAt(tokens, opened);
  const parts = compound ? [tokens.slice(at, opened + 1), tokens.slice(opened + COMPOUND_TOKENS - 1, nounAt + 1)] : [tokens.slice(at, nounAt + 1)];
  return parts.every((part) => joinedBySpace(source, part));
};

const endsAfterNoun = (tokens: readonly Token[], opened: number, nounAt: number, finite: ReadonlySet<string>): boolean =>
  endsNounPhrase(tokens[nounAt + 1], finite) || (numberCompoundAt(tokens, opened) && beforeCounted(tokens, nounAt + 1));

const differsInNumber = (noun: Token | undefined, determiner: Determiner, lists: AgreementLists): noun is Token =>
  isCommonNoun(noun) && hasOneNumber(noun, lists.invariant) && isPlural(noun) !== determiner.plural;

type NounPhrase = { readonly at: number; readonly modifiers: readonly Token[]; readonly nounAt: number };

/**
 * some of those の後ろの動詞の形（had nothing / made real money）は、those を主語にした述語とも読める。名詞の後ろに助動詞が
 * 続けば（some of these flagged post are）、動詞はそちらなので、名詞の前の語は修飾語。
 */
const predicatesShare = (tokens: readonly Token[], phrase: NounPhrase, determiner: Determiner, lists: AgreementLists): boolean => {
  const opening = phrase.modifiers.find((token) => token.pos !== "ADV");
  const shared = standsAlone(determiner) && lists.partitive !== undefined && followsShare(tokens, phrase.at, lists.partitive);
  const next = tokens.slice(phrase.nounAt + 1).find((token) => token.pos !== "ADV");
  return (
    shared &&
    opening?.pos === "VERB" &&
    opening.features?.["VerbForm"] !== "Ger" &&
    !(next !== undefined && (next.pos === "AUX" || lists.finite.has(lower(next))))
  );
};

/** 形は合っていなくても、限定詞と名詞の書き違いではない所。 */
const isRuledOut = (tokens: readonly Token[], phrase: NounPhrase, determiner: Determiner, lists: AgreementLists): boolean =>
  phraseAt(tokens, phrase.nounAt, lists.singularPhrase ?? []) > 0 || predicatesShare(tokens, phrase, determiner, lists);

const numberSlipAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const determiner = determinerAt(tokens, at, lists);
  if (determiner === undefined || isNamePart(tokens, at) || isLetterName(tokens, at, determiner)) return undefined;
  const bound = standsAlone(determiner) && followsPreposition(tokens, at, lists.prepositions);
  const opened = at + determiner.length;
  const modifiersAt = opened + compoundLengthAt(tokens, opened);
  const modifiers = modifiersAfter(tokens, modifiersAt, lists.count, bound);
  if (modifiers === undefined || !readsAsDeterminer(determiner, modifiers, bound)) return undefined;
  const nounAt = modifiersAt + modifiers.length;
  const noun = tokens[nounAt];
  if (!differsInNumber(noun, determiner, lists)) return undefined;
  // A file name or a path (a quotes.json, a docs/ folder) is spelled as it must be, not counted.
  if (isPartOfAddress(source, noun.span.start, noun.span.end)) return undefined;
  if (mayBeVerb(determiner, modifiers, noun, tokens[nounAt + 1], lists.finite, bound)) return undefined;
  if (isRuledOut(tokens, { at, modifiers, nounAt }, determiner, lists)) return undefined;
  if (!endsAfterNoun(tokens, opened, nounAt, lists.finite) || !isSpacedPhrase(source, tokens, at, opened, nounAt)) return undefined;
  return isPartOfLongerWord(source, determiner.head, noun) ? undefined : slipOf("number", source, determiner.head, noun);
};

const isBaseVerb = (token: Token | undefined): boolean => token?.pos === "VERB" && token.features?.["VerbForm"] === undefined;

/** 前置詞の目的語の頭の所有の語の後ろの助動詞は名詞（at its will take away の will）。 */
const isNounAfterPreposition = (tokens: readonly Token[], at: number): boolean => tokens[at - 1]?.pos === "ADP";

/**
 * 所有の語の直後の be（their is）か、助動詞 + 動詞の原形（Your can check）。名詞にもなる助動詞（your will）は動詞が続くときだけで、
 * 前置詞の後ろ（at its will）では数えない。
 */
const possessiveSlipAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const [possessive, verb] = [tokens[at], tokens[at + 1]];
  if (possessive === undefined || verb === undefined || !lists.possessive.has(lower(possessive))) return undefined;
  // 大文字だけの語は略語（Your AM = account manager）。
  const auxiliary = verb.pos === "AUX" && isBaseVerb(tokens[at + 2]) && !isNounAfterPreposition(tokens, at);
  const verbal = LOWER.test(verb.surface) && (lists.finite.has(lower(verb)) || auxiliary);
  if (!verbal || !joinedBySpace(source, [possessive, verb]) || isPartOfLongerWord(source, possessive, verb)) return undefined;
  const slip = slipOf("possessive", source, possessive, verb);
  return lists.homophones?.has(slip.word.toLowerCase()) === true ? undefined : slip;
};

/** ones of the most。前に限定詞・形容詞・代名詞があれば、ones は代名詞（the ones of the most use）。 */
const misnumberedAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const span = tokens.slice(at, at + phraseAt(tokens, at, lists.misnumbered));
  const [first, last, previous] = [span[0], span.at(-1), tokens[at - 1]];
  if (first === undefined || last === undefined || (previous !== undefined && PREDICATE_TAIL.has(previous.pos))) return undefined;
  return joinedBySpace(source, span) ? slipOf("number", source, first, last) : undefined;
};

/**
 * 冠詞のすぐ後ろの、冠詞の後ろに立たない限定詞（the some roads、a the report）。一つを書き直して、もう一つを消し忘れた跡。
 * 文の途中の大文字の冠詞は名前の一部、形容詞や数の後ろの a は記号の名前、大文字の限定詞は名前（the Each family）。
 */
const doubledDeterminerAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const [article, second] = [tokens[at], tokens[at + 1]];
  if (article === undefined || second === undefined || !isArticle(article) || !lists.afterArticle.has(lower(second))) return undefined;
  // The same word twice (the the) is doubled-word's.
  if (lower(article) === lower(second)) return undefined;
  const determiner = { head: article, length: 1, plural: false };
  if (isNamePart(tokens, at) || isLetterName(tokens, at, determiner) || !LOWER.test(second.surface.charAt(0))) return undefined;
  if (!joinedBySpace(source, [article, second]) || isPartOfLongerWord(source, article, second)) return undefined;
  return slipOf("determiner", source, article, second);
};

/** 名詞の後ろで、目的語の頭になる品詞。名詞は目的語を取らないので、ここに立つ名詞は動詞の書き損じ。 */
const OBJECT_START = new Set(["NOUN", "PROPN", "DET", "PRON"]);

/**
 * to と動詞の原形と and の後ろの、目的語を取る派生名詞（to safely watch and photography wildlife）。動詞を並べる所に、名詞を書いた跡。
 * 名詞の後ろに目的語が無ければ（to hike and photography.）、名詞句を並べた文かもしれないので数えない。
 */
const conjunctSlipAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const to = tokens[at];
  if (to === undefined || to.pos !== "PART" || lower(to) !== "to") return undefined;
  const verbAt = tokens.findIndex((token, index) => index > at && token.pos !== "ADV");
  const [verb, and, noun, object] = [tokens[verbAt], tokens[verbAt + 1], tokens[verbAt + 2], tokens[verbAt + 3]];
  if (verbAt === -1 || !isBaseVerb(verb) || and === undefined || lower(and) !== "and" || !isCommonNoun(noun)) return undefined;
  const meant = lists.nounForVerb?.get(lower(noun));
  if (meant === undefined || object === undefined || !OBJECT_START.has(object.pos)) return undefined;
  const span = tokens.slice(at, verbAt + 3);
  if (!joinedBySpace(source, span) || !joinedBySpace(source, [noun, object])) return undefined;
  return { ...slipOf("conjunct", source, to, noun), verb: meant };
};

const modalSlipAt = (source: string, tokens: readonly Token[], at: number): Slip | undefined => {
  const verbAt = modalVerbAt(tokens, at);
  const span = verbAt === undefined ? [] : tokens.slice(at, verbAt + 1);
  const [first, last] = [span[0], span.at(-1)];
  if (first === undefined || last === undefined || !joinedBySpace(source, span)) return undefined;
  return slipOf("modal", source, first, last);
};

const partitiveSlipAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const verbAt = lists.partitive === undefined ? undefined : partitiveVerbAt(tokens, at, lists.partitive);
  const span = verbAt === undefined ? [] : tokens.slice(at, verbAt + 1);
  const [first, last] = [span[0], span.at(-1)];
  if (first === undefined || last === undefined || !joinedBySpace(source, span)) return undefined;
  return slipOf("partitive", source, first, last);
};

const ableSlipAt = (source: string, tokens: readonly Token[], at: number): Slip | undefined => {
  const beAt = ableWithoutToAt(tokens, at);
  const span = beAt === undefined ? [] : tokens.slice(beAt, at + 2);
  const [first, last] = [span[0], span.at(-1)];
  if (first === undefined || last === undefined || !joinedBySpace(source, span)) return undefined;
  return slipOf("able", source, first, last);
};

const auxiliarySlipAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const form = lists.auxiliary === undefined ? undefined : auxiliaryFormAt(source, tokens, at, lists.auxiliary);
  return form === undefined ? undefined : { ...slipOf(form.variant, source, form.first, form.last), verb: form.verb };
};

const quantitySlipAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const found = lists.quantity === undefined ? undefined : quantityOfAt(tokens, at, lists.quantity);
  const span = found === undefined ? [] : tokens.slice(found.first, found.last + 1);
  const [first, last] = [span[0], span.at(-1)];
  if (first === undefined || last === undefined || !joinedBySpace(source, span)) return undefined;
  return slipOf("quantity", source, first, last);
};

const subjectSlipAt = (source: string, tokens: readonly Token[], at: number, lists: AgreementLists): Slip | undefined => {
  const verbAt = lists.subject === undefined ? undefined : pluralSubjectVerbAt(tokens, at, lists.subject);
  const [first, last] = [tokens[at], verbAt === undefined ? undefined : tokens[verbAt]];
  return first === undefined || last === undefined ? undefined : slipOf("subject", source, first, last);
};

/** 見つける順。前のものが見つけた語には、後ろのものを試さない。 */
const SLIP_FINDERS: readonly SlipFinder<AgreementLists>[] = [
  numberSlipAt,
  possessiveSlipAt,
  misnumberedAt,
  doubledDeterminerAt,
  conjunctSlipAt,
  modalSlipAt,
  partitiveSlipAt,
  ableSlipAt,
  auxiliarySlipAt,
  quantitySlipAt,
  subjectSlipAt,
  ...phraseSlipFinders,
];

export const agreementIn = (source: string, tokens: readonly Token[], lists: AgreementLists): Slip[] =>
  tokens.flatMap((_, at) => {
    const slip = SLIP_FINDERS.reduce<Slip | undefined>((found, find) => found ?? find(source, tokens, at, lists), undefined);
    return slip === undefined ? [] : [slip];
  });

const setOf = (lexicon: Lexicon | undefined): ReadonlySet<string> => new Set((lexicon ?? []).map((entry) => entry.pattern.toLowerCase()));

const rewritesOf = (lexicon: Lexicon | undefined): ReadonlyMap<string, string> =>
  new Map((lexicon ?? []).flatMap((entry): [string, string][] => (entry.rewrite === undefined ? [] : [[entry.pattern.toLowerCase(), entry.rewrite]])));

const listsOf = (lexicons: Readonly<Record<string, Lexicon>>): AgreementLists => {
  const [singular, count, invariant] = [lexicons["singular-determiner"] ?? [], setOf(lexicons["count-adjective"]), setOf(lexicons["invariant-noun"])];
  const finite = setOf(lexicons["finite-auxiliary"]);
  const partitive = partitiveListsOf(lexicons["partitive-subject"]);
  return {
    singular,
    plural: lexicons["plural-determiner"] ?? [],
    invariant,
    singularPhrase: lexicons["singular-phrase"] ?? [],
    count,
    possessive: setOf(lexicons["dependent-possessive"]),
    finite,
    misnumbered: lexicons["misnumbered-phrase"] ?? [],
    afterArticle: setOf(lexicons["determiner-after-article"]),
    prepositions: setOf(lexicons["object-preposition"]),
    homophones: setOf(lexicons["homophone-slip"]),
    nounForVerb: rewritesOf(lexicons["noun-for-verb"]),
    partitive,
    auxiliary: auxiliaryListsOf(lexicons["auxiliary-verb-form"], lexicons["auxiliary-context"]),
    quantity: quantityListsOf(lexicons["quantity-of"]),
    article: articlePhrasesOf(lexicons["article-phrase"]),
    aside: asideListsOf(lexicons["open-aside"], finite),
    laterThan: laterThanListsOf(lexicons["later-than-of"]),
    subject: subjectListsOf(lexicons["plural-subject"], { openers: partitive.openers, singular: setOf(singular), count, invariant }),
  };
};

type Read = { readonly sentence: Sentence; readonly inCell: boolean };

/** The body's sentences, then each table cell as one: a cell has no sentence ending to split at. */
const readsOf = (doc: ProseDocument): Read[] => [
  ...doc.sentences.map((sentence) => ({ sentence, inCell: false })),
  ...(doc.tableCells?.() ?? []).flatMap(({ start, end, text, tokens }) =>
    tokens === undefined ? [] : [{ sentence: { span: { start, end }, text, tokens }, inCell: true }],
  ),
];

/** A cell writes notes with no subject of their own ("a string, must be unique"), so a comma before its modal splits two notes. */
const countsIn = (inCell: boolean, slip: Slip): boolean => !(inCell && slip.variant === "comma");

export const agreementSlip: Detector = (doc): Finding[] => {
  const lists = listsOf(doc.lexicons);
  return readsOf(doc).flatMap(({ sentence, inCell }) =>
    agreementIn(doc.source, sentence.tokens ?? [], lists)
      .filter((slip) => countsIn(inCell, slip))
      .map((slip): Finding => ({
        rule: "agreement-slip",
        severity: "warning",
        line: 0,
        column: 0,
        quote: sentence.text.trim(),
        values: { word: slip.word, offset: slip.first.span.start, ...(slip.verb === undefined ? {} : { verb: slip.verb }) },
        variant: slip.variant,
      })),
  );
};
