// The words a sentence's topic (〜は) and the clauses after it are read by: a copula and its tail, a subject of its own, a new topic,
// a polite 〜ますが. topic-clause.ts puts them together into the shapes a clause ends in. Pure: tokens in, yes or no out.
import type { Token } from "./plugin.ts";

const COMMA = new Set(["、", "，"]);
export const NOMINAL = new Set(["NOUN", "PRON", "PROPN"]);
export const PREDICATE = new Set(["VERB", "AUX", "ADJ", "SCONJ"]);

/**
 * The copula that says what the topic is: で (ものである; read as a particle in 事業ではなく) and です. な before a noun is not a
 * predicate.
 */
export const isCopula = (token: Token | undefined): boolean =>
  token?.surface === "で" ? token.pos === "AUX" || token.pos === "ADP" : token?.pos === "AUX" && token.lemma === "です";

/** The words a copula is finished with before its conjunction: あり, ござい, ます, ませ, ん, the は of ではありません. */
const COPULA_TAIL = new Set(["ある", "ござる", "ます", "ん", "ぬ", "は"]);

const isCopulaTail = (token: Token): boolean => COPULA_TAIL.has(token.lemma ?? token.surface) || COPULA_TAIL.has(token.surface);

/** Whether the words just before end are a copula and its tail (ではありません, でございます, である). */
/** The first word at or before at that is not a copula's tail. Walks back only over the tail, so each call is short. */
export const beforeTail = (tokens: readonly Token[], at: number): number => {
  const token = tokens[at];
  return token !== undefined && isCopulaTail(token) ? beforeTail(tokens, at - 1) : at;
};

export const copulaBefore = (tokens: readonly Token[], end: number): boolean => isCopula(tokens[beforeTail(tokens, end - 1)]);

export const isComma = (token: Token | undefined): boolean => COMMA.has(token?.surface ?? "");

/** A noun of its own, not a nominaliser (こと, の, ところ) that only turns the clause before it into a noun. */
export const isOwnNoun = (token: Token | undefined): boolean => NOMINAL.has(token?.pos ?? "") && token?.features?.["NounType"] !== "Dependent";

export const isParticle = (token: Token, surface: string): boolean => token.surface === surface && token.pos === "ADP";

/** A word that stands as a noun only after の: ほとんど and 多く in これらの処理のほとんどは are a part of what the の phrase names. */
const isNarrowedPart = (tokens: readonly Token[], at: number): boolean =>
  (tokens[at]?.pos === "ADV" || tokens[at]?.features?.["Adverbial"] === "Yes") && tokens[at - 1]?.surface === "の" && tokens[at - 1]?.pos === "ADP";

/** The word before at heads a subject of its own: a noun (法律は), or a part a の phrase narrows (処理のほとんどは). */
export const headsSubject = (tokens: readonly Token[], at: number): boolean => isOwnNoun(tokens[at - 1]) || isNarrowedPart(tokens, at - 1);

/** は on a compound particle after a noun of its own (販売については, 販売に関しては) or a question (どう処理しているかについては): a topic of its own. */
const isPhraseTopicAt = (tokens: readonly Token[], at: number, phraseParticles: readonly string[]): boolean => {
  const particle = tokens[at - 1];
  return particle?.pos === "ADP" && phraseParticles.includes(particle.surface) && (isOwnNoun(tokens[at - 2]) || tokens[at - 2]?.surface === "か");
};

/** A subject of its own at at: は on its head anywhere, or が on its head when lastComma is before it (-1 to take every が). */
const isOwnSubjectAt = (tokens: readonly Token[], at: number, lastComma: number, phraseParticles: readonly string[]): boolean => {
  const token = tokens[at];
  if (token === undefined) return false;
  if (isParticle(token, "は") && isPhraseTopicAt(tokens, at, phraseParticles)) return true;
  return headsSubject(tokens, at) && (isParticle(token, "は") || (isParticle(token, "が") && at > lastComma));
};

/**
 * The last place a subject of its own stands before the sentence's last word: a new topic (法律はありませんが) anywhere, or a
 * noun with が that the final predicate takes (no comma after it: 動きが見られ始めている). A noun with が inside a condition
 * (債務者が請求した場合、) is not one. -1 when there is none. A clause has a subject of its own after it when this is past it.
 */
export const lastOwnSubject = (tokens: readonly Token[], last: number, phraseParticles: readonly string[]): number => {
  const lastComma = tokens.findLastIndex((token, at) => at < last && isComma(token));
  return tokens.findLastIndex((_, at) => at < last && isOwnSubjectAt(tokens, at, lastComma, phraseParticles));
};

/** The words of the clause after a comma at from, up to the next clause stopped by a comma, or the sentence's last word. */
export const nextClause = (tokens: readonly Token[], from: number, last: number): readonly Token[] => {
  const stop = tokens.findIndex((token, at) => at > from && at < last && isComma(token) && PREDICATE.has(tokens[at - 1]?.pos ?? ""));
  return tokens.slice(from + 1, stop === -1 ? last : stop);
};

/** Whether a new topic of its own (ゴーシュは) stands after at, before the sentence's last word. */
export const newTopicAfter = (tokens: readonly Token[], at: number, last: number): boolean =>
  tokens.some((token, index) => index > at && index < last && isParticle(token, "は") && isOwnNoun(tokens[index - 1]));

/** 〜の積上げであり、: the copula's continuing あり after で, and a comma. */
export const isCopulaContinuing = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.surface === "あり" && tokens[at]?.lemma === "ある" && tokens[at - 1]?.surface === "で" && isCopula(tokens[at - 1]) && isComma(tokens[at + 1]);

/** The sentence ends on a copula (〜ものではありません, 〜ということです) or on ある after が (〜する必要があります). */
export const endsOnCopulaOrBeing = (tokens: readonly Token[], last: number): boolean => {
  const head = beforeTail(tokens, last);
  const token = tokens[head];
  return isCopula(token) || (token !== undefined && isParticle(token, "が") && tokens[head + 1]?.lemma === "ある");
};

/** A が on a noun, a nominaliser too (感染するものが増えている), past at and past the last comma: the final predicate's subject. */
export const finalGaAfter = (tokens: readonly Token[], at: number, last: number): boolean => {
  const lastComma = tokens.findLastIndex((token, index) => index < last && isComma(token));
  return tokens.some((token, index) => index > Math.max(at, lastComma) && index < last && isParticle(token, "が") && NOMINAL.has(tokens[index - 1]?.pos ?? ""));
};

/** A new topic on a noun of its own that does not set the time or the case (議論は, not 今後は), after at and before the last word. */
export const ownTopicAfter = (tokens: readonly Token[], at: number, last: number): boolean =>
  tokens.some(
    (token, index) =>
      index > at && index < last && isParticle(token, "は") && isOwnNoun(tokens[index - 1]) && tokens[index - 1]?.features?.["Adverbial"] !== "Yes",
  );

/** A new topic after at, before the last word: on a noun of its own that does not set the time, or on a compound particle (〜については). */
export const topicOfItsOwnAfter = (tokens: readonly Token[], at: number, last: number, phraseParticles: readonly string[]): boolean =>
  ownTopicAfter(tokens, at, last) ||
  tokens.some((token, index) => index > at && index < last && isParticle(token, "は") && isPhraseTopicAt(tokens, index, phraseParticles));

/** Whether another subject (が or は on a noun, or on a clause made a noun: 行うことは) stands between from and to. */
export const subjectBetween = (tokens: readonly Token[], from: number, to: number): boolean =>
  tokens.some(
    (token, at) =>
      at > from && at < to && (isParticle(token, "は") || isParticle(token, "が")) && (NOMINAL.has(tokens[at - 1]?.pos ?? "") || headsSubject(tokens, at)),
  );

const isPoliteMasu = (token: Token | undefined): boolean => token?.pos === "AUX" && token.lemma === "ます";

/** The auxiliaries a polite predicate may end on after ます: past (ました), negative (ません), negative past (ませんでした). */
const POLITE_TAILS: readonly (readonly string[])[] = [[], ["た"], ["ん"], ["ん", "でし", "た"]];

const endsPolite = (tokens: readonly Token[], at: number, tail: readonly string[]): boolean =>
  isPoliteMasu(tokens[at - tail.length - 1]) &&
  tail.every((surface, index) => tokens[at - tail.length + index]?.pos === "AUX" && tokens[at - tail.length + index]?.surface === surface);

/** The polite copula, past or not, just before at: ほとんどですが, ほとんどでしたが. */
const endsPoliteCopula = (tokens: readonly Token[], at: number): boolean => {
  const end = tokens[at - 1]?.surface === "た" && tokens[at - 1]?.pos === "AUX" ? at - 1 : at;
  const copula = tokens[end - 1];
  return copula?.pos === "AUX" && copula.lemma === "です";
};

/** 〜ておりますが / 〜しましたが / 〜できませんでしたが / 〜でしたが: a polite predicate and the contrastive が. */
export const isPoliteGa = (tokens: readonly Token[], at: number): boolean => {
  if (tokens[at]?.surface !== "が" || tokens[at]?.pos !== "SCONJ") return false;
  return POLITE_TAILS.some((tail) => endsPolite(tokens, at, tail)) || endsPoliteCopula(tokens, at);
};

/** A topic on a noun that sets the time or the case (普及以前は, 決定後は): it frames a clause, not the whole sentence. */
export const isSettingTopic = (tokens: readonly Token[], topic: number): boolean => tokens[topic - 1]?.features?.["Adverbial"] === "Yes";

/** A word of a name (赤澤, 大臣), not a noun that sets the time or the case (今後, 当日). */
const isNameWord = (token: Token): boolean => NOMINAL.has(token.pos) && token.features?.["Adverbial"] !== "Yes";

/** A prefix bound to the noun after it (本事業, 同社, 各部): the tagger reads it as a bound adjective. */
const isNounPrefix = (token: Token | undefined): boolean => token?.pos === "ADJ" && token.features?.["Bound"] === "Yes";

/**
 * 石破総理大臣は…明らかにしましたが、赤澤大臣は…どう考えているか / 〜しておりますが、本事業は、…: a noun (a prefix or a determiner,
 * その差額は, may stand before it) and は straight after the comma is a topic of its own that the rest of the sentence is said of, when no subject of its own
 * (が) follows it. A phrase before は (〜した行為は) is not one.
 */
export const newNameTopicRunsToEnd = (tokens: readonly Token[], comma: number, last: number): boolean => {
  const start = isNounPrefix(tokens[comma + 1]) || tokens[comma + 1]?.pos === "DET" ? comma + 2 : comma + 1;
  const topic = tokens.findIndex((token, index) => index >= start && !isNameWord(token));
  const wa = tokens[topic];
  return topic > start && wa !== undefined && isParticle(wa, "は") && lastOwnSubject(tokens, last, []) <= topic;
};

/** A noun after の: one that sets the time on its own (結果, 最後) names a thing once a の phrase narrows it (実際の結果, 交渉の最後). */
const isNarrowedNoun = (tokens: readonly Token[], at: number): boolean => {
  const before = tokens[at - 1];
  return NOMINAL.has(tokens[at]?.pos ?? "") && before !== undefined && isParticle(before, "の");
};

/** A word of a phrase that only names: a name word, の between two of them, or an adverb that の makes a noun of (実際の). */
const isPhraseWord = (tokens: readonly Token[], at: number): boolean => {
  const [before, token, after] = [tokens[at - 1], tokens[at], tokens[at + 1]];
  if (token === undefined || after === undefined) return false;
  if (isParticle(token, "の")) return before !== undefined && (isNameWord(before) || before.pos === "ADV") && NOMINAL.has(after.pos);
  return isNameWord(token) || isNarrowedNoun(tokens, at) || (token.pos === "ADV" && isParticle(after, "の"));
};

/**
 * 〜ておりますが、当社の配当方針は、… / 実際の結果は、…: a phrase of nouns joined by の (a prefix may stand before it) and は, set
 * off by its own comma, straight after the comma: a topic of its own that the rest of the sentence is said of, whatever subject
 * follows. A clause before the noun (先月に決めた方針は) is not one; a bare name (営業部長は、) is newNameTopicRunsToEnd's.
 */
export const newPhraseTopicSetOff = (tokens: readonly Token[], comma: number): boolean => {
  const start = isNounPrefix(tokens[comma + 1]) ? comma + 2 : comma + 1;
  const wa = tokens.findIndex((token, index) => index >= start && !isPhraseWord(tokens, index));
  const topic = tokens[wa];
  const head = tokens[wa - 1];
  const names = head !== undefined && (isNameWord(head) || isNarrowedNoun(tokens, wa - 1));
  const narrowed = tokens.slice(start, wa).some((token) => isParticle(token, "の"));
  return wa > start && topic !== undefined && names && narrowed && isParticle(topic, "は") && isComma(tokens[wa + 1]);
};

/** A copula, past or not, just before at: 日本であった, 日本だ, 日本です. */
export const copulaEndsBefore = (tokens: readonly Token[], at: number): boolean => {
  const end = tokens[at - 1]?.surface === "た" && tokens[at - 1]?.pos === "AUX" ? at - 1 : at;
  const before = tokens[end - 1];
  return copulaBefore(tokens, end) || (before?.surface === "だ" && before.lemma === "だ");
};

/** The nominaliser の a cleft's topic stands on (来てほしいのは). */
export const isCleftTopic = (tokens: readonly Token[], topic: number): boolean =>
  tokens[topic - 1]?.surface === "の" && tokens[topic - 1]?.features?.["NounType"] === "Dependent";

/** The passive auxiliary (予想され, 求められ). */
export const PASSIVE_AUX = new Set(["れる", "られる"]);

/** The verbs of a belief the passive reports (〜と考えられる, 〜とされる). */
const BELIEVED = new Set(["考える", "する", "見る", "思う"]);

/**
 * 時期は、…危険が高い時期と考えられることから、: the topic's own noun said again before と and a passive of belief, just before start. The
 * subjects between are inside what that noun is said to be.
 */
export const restatesTopic = (tokens: readonly Token[], topic: number, start: number): boolean =>
  isBeliefBefore(tokens, start) && isOwnNoun(tokens[topic - 1]) && tokens[start - 4]?.surface === tokens[topic - 1]?.surface;

/** と and a passive of belief just before start (〜と考えられる, 〜とされる). */
const isBeliefBefore = (tokens: readonly Token[], start: number): boolean => {
  const passive = tokens[start - 1];
  const quote = tokens[start - 3];
  return (
    passive?.pos === "AUX" &&
    PASSIVE_AUX.has(passive.lemma ?? "") &&
    BELIEVED.has(tokens[start - 2]?.lemma ?? "") &&
    quote !== undefined &&
    isParticle(quote, "と")
  );
};
