import type { Token } from "./plugin.ts";

// How a Japanese word is used in its sentence, for orthographic-variant: uses a guide writes apart (見て下さい, 資料を下さい) are
// compared apart, and pieces that are not words of their own are left out.

/** A word, the two words before it and the two after it, in its sentence. */
export type InContext = {
  readonly token: Token;
  readonly previous: Token | undefined;
  readonly before: Token | undefined;
  readonly following?: readonly Token[];
};

/** A verb's て-form the tokenizer read as a conjunction (追って at the head of a sentence): a kanji stem and て or で. Connectives (そして, それで) are kana. */
const TE_FORM_CONJUNCTION = /^\p{Script=Han}.*[てで]$/u;

/** After a て-form (見てみる). The tokenizer reads the て as a joining word, or the whole て-form as a conjunction (追って / みる). */
const followsTeForm = (previous: Token | undefined): boolean =>
  (previous?.pos === "SCONJ" && (previous.surface === "て" || previous.surface === "で")) ||
  (previous?.pos === "CCONJ" && TE_FORM_CONJUNCTION.test(previous.surface));

/** は or も after a word ending in で, て or く: the ない after them negates (事実ではない, どれでもない, 高くはない); it is not 無い. */
const TOPIC_AFTER_LINK = new Set(["は", "も"]);
const LINK_END = /[でてく]$/u;
const NEGATION = new Set(["ない", "無い"]);

/** では and でも read as one word after a space (2 ではなく). */
const LINK_AND_TOPIC = new Set(["では", "でも"]);

const followsLinkAndTopic = (previous: Token | undefined, before: Token | undefined): boolean =>
  LINK_AND_TOPIC.has(previous?.surface ?? "") || (previous?.pos === "ADP" && TOPIC_AFTER_LINK.has(previous.surface) && LINK_END.test(before?.surface ?? ""));

const negatesAfterTopic = ({ token, previous, before }: InContext): boolean =>
  token.pos === "ADJ" && NEGATION.has(token.lemma ?? "") && followsLinkAndTopic(previous, before);

const isHelper = (word: InContext): boolean => word.token.features?.["Bound"] === "Yes" || followsTeForm(word.previous) || negatesAfterTopic(word);

/**
 * A verb the tokenizer reads as a full verb, taken for a helper only because a て-form stands before it: 見た in 並んで見た is
 * the next act, 見る in 書いて見る a helper, and the form cannot tell them apart.
 */
export const isHelperByTeFormOnly = (word: InContext): boolean =>
  word.token.pos === "VERB" && word.token.features?.["Bound"] !== "Yes" && followsTeForm(word.previous);

/** The verb whose て-form stands before the word (まとめる in まとめてみる), or undefined after no て-form. */
export const teFormVerbOf = ({ previous, before }: InContext): string | undefined => {
  if (!followsTeForm(previous)) return undefined;
  return (previous?.pos === "SCONJ" ? before : previous)?.lemma;
};

export const isTouching = (left: Token | undefined, right: Token): boolean => left !== undefined && left.span.end === right.span.start;

export const HIRAGANA_ONLY = /^[ぁ-ゖー]+$/u;

/** A kana noun written onto a noun (全員ぶん): a suffix, which may not be the free noun of the same reading (文). */
const isKanaSuffix = ({ token, previous }: InContext): boolean =>
  token.pos === "NOUN" && previous?.pos === "NOUN" && isTouching(previous, token) && HIRAGANA_ONLY.test(token.surface);

/** The verb of an idiom (気をつける): the noun, the particle and the verb's dictionary form are in the idiom lexicon. */
const isIdiomVerb = ({ token, previous, before }: InContext, idioms: ReadonlySet<string>): boolean =>
  token.pos === "VERB" && previous?.pos === "ADP" && before !== undefined && idioms.has(`${before.surface}${previous.surface}${token.lemma ?? token.surface}`);

const TE = new Set(["て", "で"]);
const COMMA = new Set(["、", "，", ","]);

/**
 * A listed verb's て-form that opens its sentence and is followed by a comma (あわせて、…): a conjunction ("in addition"), which
 * many guides write in kana while the verb (日程を合わせる) keeps its kanji.
 */
const isTeFormConjunction = ({ token, previous, following }: InContext): boolean =>
  token.pos === "VERB" &&
  (previous === undefined || previous.pos === "PUNCT") &&
  TE.has(following?.[0]?.surface ?? "") &&
  COMMA.has(following?.[1]?.surface ?? "");

/**
 * A listed adverb that opens its sentence with a comma after it (さらに、), right after a dash or a bracket (――もっとも), or that
 * stands between two commas (推進し、さらに、): there it joins what follows to what came before. Opening a sentence alone
 * (さらに高い成果を) or after one comma (今後、さらに増える) it may still be the adverb.
 */
const isOpeningAdverb = ({ token, previous, before, following }: InContext): boolean => {
  if (token.pos !== "ADV") return false;
  const commaAfter = COMMA.has(following?.[0]?.surface ?? "");
  if (previous === undefined) return commaAfter;
  if (COMMA.has(previous.surface)) return commaAfter;
  return previous.pos === "PUNCT" && before === undefined;
};

const isConjunctionUse = (word: InContext, conjunctions: ReadonlySet<string>): boolean =>
  conjunctions.has(word.token.lemma ?? "") && (isTeFormConjunction(word) || isOpeningAdverb(word));

/** と, or と and は or も (〜ともみられる): the quotative particle before a verb of judging. */
const QUOTATIVE = "と";
const QUOTATIVE_TOPIC = new Set(["は", "も"]);
const PASSIVE = new Set(["られる", "れる"]);

const followsQuotative = (previous: Token | undefined, before: Token | undefined): boolean =>
  previous?.pos === "ADP" && (previous.surface === QUOTATIVE || (QUOTATIVE_TOPIC.has(previous.surface) && before?.surface === QUOTATIVE));

/** The particles of the subject before an observing られる (増加がみられる, 発生はみられない); after を it is looking (映画を見られる). */
const OBSERVED_SUBJECT = new Set(["が", "は", "も"]);

const isObserved = (previous: Token | undefined, following: readonly Token[] | undefined): boolean =>
  previous?.pos === "ADP" && OBSERVED_SUBJECT.has(previous.surface) && PASSIVE.has(following?.[0]?.lemma ?? "");

/** The particle of a standpoint (費用からみて): the verb joined to what follows by て, と or ば judges from there. */
const STANDPOINT = "から";

const isFromStandpoint = (previous: Token | undefined, following: readonly Token[] | undefined): boolean =>
  previous?.pos === "ADP" && previous.surface === STANDPOINT && following?.[0]?.pos === "SCONJ";

/** A listed verb after the quotative と (〜とみる), observing with られる (増加がみられる) or judging from a standpoint (〜からみて): not looking. */
const isJudgingUse = ({ token, previous, before, following }: InContext, judging: ReadonlySet<string>): boolean =>
  token.pos === "VERB" &&
  judging.has(token.lemma ?? "") &&
  (followsQuotative(previous, before) || isObserved(previous, following) || isFromStandpoint(previous, following));

/** The particle 以て follows where 持つ never does: 〜でもって. */
const MEANS_PARTICLE = "で";
const VERB_LIKE = new Set(["VERB", "AUX"]);

/** The object particle: 以て after a word no hand holds (〜することをもって). */
const OBJECT_PARTICLE = "を";

/** A listed verb after で, its て-form with no verb after it (電子でもって申請する): 持つ is never after で (手で持って運ぶ goes on). */
const isAfterMeansParticle = ({ previous, following }: InContext): boolean =>
  previous?.surface === MEANS_PARTICLE && TE.has(following?.[0]?.surface ?? "") && following?.[1] !== undefined && !VERB_LIKE.has(following[1].pos);

/** A listed verb after を on a word no hand holds (採用することをもって): 持つ is never done to a こと. */
const isAfterUnheldObject = ({ previous, before }: InContext, unheld: ReadonlySet<string>): boolean =>
  previous?.surface === OBJECT_PARTICLE && unheld.has(before?.surface ?? "");

/** The kana て-form right after a listed adverb (まずもって御礼を申し上げる): one set adverb, not 持つ. */
const isInSetAdverb = ({ token, previous, following }: InContext, unheld: ReadonlySet<string>): boolean =>
  previous?.pos === "ADV" && unheld.has(previous.surface) && HIRAGANA_ONLY.test(token.surface) && TE.has(following?.[0]?.surface ?? "");

/** The て-form with する right after it (最新の装置をもってしても): nobody does 持って to a thing. */
const isMadeToDo = ({ previous, following }: InContext): boolean =>
  previous?.surface === OBJECT_PARTICLE && TE.has(following?.[0]?.surface ?? "") && following?.[1]?.lemma === "する";

/**
 * A listed verb read as 以て, "by means of": after で (電子でもって申請する), after を on a listed word no hand holds
 * (することをもって), before する (装置をもってしても) or in a set adverb (まずもって). After を on another word the two read alike (決意をもって, 信念を持って), and are compared as one word.
 */
const isMeansUse = (word: InContext, means: ReadonlySet<string>, unheld: ReadonlySet<string>): boolean =>
  word.token.pos === "VERB" &&
  means.has(word.token.lemma ?? "") &&
  (isInSetAdverb(word, unheld) || (word.previous?.pos === "ADP" && (isAfterMeansParticle(word) || isAfterUnheldObject(word, unheld) || isMadeToDo(word))));

/**
 * A listed light verb after the quotative と (議題といたします): the humble する, as it is written onto a noun (開会いたします),
 * where the tokenizer marks it bound. The full verb takes を (思いを致す).
 */
const isLightVerbAfterQuotative = ({ token, previous }: InContext, lightVerbs: ReadonlySet<string>): boolean =>
  token.pos === "VERB" && lightVerbs.has(token.lemma ?? "") && previous?.pos === "ADP" && previous.surface === QUOTATIVE;

/** A noun and the なく written onto it that close an adverbial phrase (欠かすことなく), not followed by て (ことなくて, the adjective's own form). */
const isAdverbialNegation = ({ token, previous, following }: InContext, adverbials: ReadonlySet<string>): boolean =>
  token.pos === "ADJ" && isTouching(previous, token) && adverbials.has(`${previous?.surface ?? ""}${token.surface}`) && !TE.has(following?.[0]?.surface ?? "");

/**
 * The lexicons that set a word's use apart: idioms (気をつける), conjunctions (あわせて、), judging (〜とみられる), katakana
 * spellings that name a sense of their own (モノ for goods), 以て (〜でもって), light verbs (〜といたします) and set adverbial endings (〜ことなく).
 */
export type Uses = {
  readonly idioms: ReadonlySet<string>;
  readonly conjunctions: ReadonlySet<string>;
  readonly judging: ReadonlySet<string>;
  readonly senses: ReadonlySet<string>;
  readonly means: ReadonlySet<string>;
  readonly unheld: ReadonlySet<string>;
  readonly lightVerbs: ReadonlySet<string>;
  readonly adverbials: ReadonlySet<string>;
};

/**
 * A verb written straight onto the verb after it (出来上る, 書き込む): the head of a compound verb, which keeps the compound's spelling.
 * Its use is keyed by the verb after it: 出来上る and できかねる are two words, and only heads of one compound are compared.
 */
const isCompoundVerbHead = ({ token, following }: InContext): boolean => {
  const next = following?.[0];
  return token.pos === "VERB" && next?.pos === "VERB" && isTouching(token, next);
};

/** A verb written straight onto the verb before it (貼り付ける, 書き込む): the tail of a compound verb, not the verb alone (番号をつける). */
const isCompoundVerbTail = ({ token, previous }: InContext): boolean => token.pos === "VERB" && previous?.pos === "VERB" && isTouching(previous, token);

/**
 * A noun joined by や or と to a noun after it (物やサービス): it names a thing alongside the other, as the full noun does, even
 * where the tokenizer reads it as the dependent noun (延長するもの).
 */
const isCoordinatedThing = ({ token, following }: InContext): boolean => {
  const [joiner, partner] = following ?? [];
  return token.pos === "NOUN" && joiner?.pos === "CCONJ" && partner?.pos === "NOUN" && partner.features?.["NounType"] !== "Dependent";
};

/** A noun spelled as a verb's stem with its okurigana (取り消し, 申し込み). */
const STEM_WITH_OKURIGANA = /\p{Script=Han}[ぁ-ゖ]+$/u;

/**
 * The end of a verb no noun is read as: する after a verbal noun (撤回し) or a helper (させ). A verb's stem like 申込み may be a
 * noun the tokenizer reads as the verb (申込み、取消し、変更の手続).
 */
const isPlainVerbEnd = (token: Token | undefined): boolean => token?.features?.["VerbType"] === "Light" || token?.pos === "AUX";

/**
 * A noun spelled as a verb's stem between commas, after a verb (撤回し、取り消し、又は変更する): one of a list of verbs, which the
 * tokenizer reads as the noun without the を before it. The noun (取消しの請求) is written apart from the verb by many guides.
 */
const isVerbInList = ({ token, previous, before, following }: InContext): boolean =>
  token.pos === "NOUN" &&
  STEM_WITH_OKURIGANA.test(token.surface) &&
  COMMA.has(previous?.surface ?? "") &&
  isPlainVerbEnd(before) &&
  COMMA.has(following?.[0]?.surface ?? "");

/** A word used freely, or as a helper: a bound noun after a word is a suffix, and anything else bound a helper. */
const helperUseOf = (word: InContext, lightVerbs: ReadonlySet<string>): string => {
  if ((!isHelper(word) && !isLightVerbAfterQuotative(word, lightVerbs)) || isCoordinatedThing(word)) return "free";
  return word.token.pos === "NOUN" && word.token.features?.["NounType"] !== "Dependent" ? "suffix" : "bound";
};

/**
 * A helper verb or a dependent noun (見て下さい, その事) is written kana by many guides while the full word keeps its kanji (資料を下さい).
 * The two uses are compared apart, so a document that follows that convention is consistent. A suffix (業務用, 全員ぶん) is a third use:
 * it is not the dependent noun of the same reading (このように). The verb of an idiom (気をつける) is a fourth, and a
 * conjunction (あわせて、, さらに、) a fifth, a verb of judging (〜とみられる) a sixth, a katakana spelling with a sense of its own (モノ)
 * a seventh, the head of a compound verb (出来上る) an eighth, its tail (貼り付ける) a ninth, 以て (〜でもって) a tenth, a verb's stem in a
 * list of verbs (撤回し、取り消し、) an eleventh and a set adverbial ending (〜ことなく) a twelfth. A light verb after と (議題といたします) is a helper.
 */
export const useOf = (word: InContext, { idioms, conjunctions, judging, senses, means, unheld, lightVerbs, adverbials }: Uses): string => {
  if (isIdiomVerb(word, idioms)) return "idiom";
  if (isMeansUse(word, means, unheld)) return "means";
  if (isConjunctionUse(word, conjunctions)) return "conjunction";
  if (isJudgingUse(word, judging)) return "judging";
  if (senses.has(word.token.surface)) return "sense";
  if (isCompoundVerbHead(word)) return `compound-verb:${word.following?.[0]?.lemma ?? ""}`;
  if (isCompoundVerbTail(word)) return "compound-tail";
  if (isKanaSuffix(word)) return "suffix";
  if (isVerbInList(word)) return "verb-in-list";
  if (isAdverbialNegation(word, adverbials)) return "adverbial";
  return helperUseOf(word, lightVerbs);
};

/** One katakana and then kana that is not katakana (スる): no verb stem is one katakana long, as サボる and ググる are two. */
const ONE_KATAKANA_HEAD = /^\p{Script=Katakana}(?!\p{Script=Katakana})/u;
const KATAKANA_END = /\p{Script=Katakana}$/u;

/** A piece the tokenizer cut out of a katakana run (ミスっ read as ミ and スる): not a word of its own. */
export const isCutFromKatakana = ({ token, previous }: InContext): boolean =>
  ONE_KATAKANA_HEAD.test(token.surface) && token.surface.length > 1 && isTouching(previous, token) && KATAKANA_END.test(previous?.surface ?? "");

const KATAKANA_ONLY = /^[\p{Script=Katakana}ー]+$/u;

const isKatakanaToken = (token: Token | undefined): boolean => token !== undefined && KATAKANA_ONLY.test(token.surface);

/**
 * A katakana word the tokenizer cut out of a longer katakana run (カイ of ラオカイ): a piece of a foreign name, whose sound
 * meets a kanji word of the same reading (峡) by chance.
 */
export const isPieceOfKatakanaRun = ({ token, previous, following }: InContext): boolean => {
  const next = following?.[0];
  if (!isKatakanaToken(token)) return false;
  return (isKatakanaToken(previous) && isTouching(previous, token)) || (next !== undefined && isKatakanaToken(next) && isTouching(token, next));
};

/**
 * で read as the verb 出る right after a word with no particle between (JSON でない): the copula's で, which the tokenizer
 * misreads after a space or a name. 出る after a particle (結果がでない) or at the head of a sentence (でない音) is the verb.
 */
export const isCopulaReadAsVerb = ({ token, previous }: InContext): boolean =>
  token.pos === "VERB" && token.surface === "で" && previous !== undefined && previous.pos !== "ADP";

const ONE_HIRAGANA = /^[ぁ-ゖ]$/u;
const ONTO_PRONOUN = new Set(["PRON"]);
const ONTO_WORD = new Set(["NOUN", "ADJ"]);

/**
 * A kana verb written onto the word before it with no particle between: after a pronoun (私みたような) it is not a verb at all,
 * and one kana after a noun or adjective (誂ら|え, 引き易|え) is okurigana the tokenizer cut off. Neither is 見る or 得る.
 */
export const isWrittenOntoWord = ({ token, previous }: InContext): boolean =>
  token.pos === "VERB" &&
  HIRAGANA_ONLY.test(token.surface) &&
  isTouching(previous, token) &&
  (ONTO_PRONOUN.has(previous?.pos ?? "") || (ONTO_WORD.has(previous?.pos ?? "") && ONE_HIRAGANA.test(token.surface)));

/** A numeral (三 of 三十): a number, not a word, though its reading meets one (岡田さん). */
export const isNumeral = (token: Token): boolean => token.features?.["NumType"] === "Card";
