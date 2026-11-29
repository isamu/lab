// Where a sentence's topic (〜は) gets its own predicate when that is not the end of the sentence: the topic is said to be
// something and the sentence goes on with another clause (この道行きは安易なものではありませんが、…). Pure: tokens in, an index out.
import type { Token } from "./plugin.ts";

const COMMA = new Set(["、", "，"]);
const NOMINAL = new Set(["NOUN", "PRON", "PROPN"]);
const PREDICATE = new Set(["VERB", "AUX", "ADJ", "SCONJ"]);
/** The nouns a restrictive であって leads to: 失業者であって、支援の必要がある者. */
const RESTRICTED_HEADS = new Set(["者", "もの", "物", "方"]);
/** Verbs that report what others say or think (〜と言われている). とされる is a rule's wording, not a report. */
const REPORTING = new Set(["言う", "思う", "考える", "見る", "伝える"]);

/**
 * The copula that says what the topic is: で (ものである; read as a particle in 事業ではなく) and です. な before a noun is not a
 * predicate.
 */
const isCopula = (token: Token | undefined): boolean =>
  token?.surface === "で" ? token.pos === "AUX" || token.pos === "ADP" : token?.pos === "AUX" && token.lemma === "です";

/** The words a copula is finished with before its conjunction: あり, ござい, ます, ませ, ん, the は of ではありません. */
const COPULA_TAIL = new Set(["ある", "ござる", "ます", "ん", "ぬ", "は"]);

const isCopulaTail = (token: Token): boolean => COPULA_TAIL.has(token.lemma ?? token.surface) || COPULA_TAIL.has(token.surface);

/** Whether the words just before end are a copula and its tail (ではありません, でございます, である). */
/** The first word at or before at that is not a copula's tail. Walks back only over the tail, so each call is short. */
const beforeTail = (tokens: readonly Token[], at: number): number => {
  const token = tokens[at];
  return token !== undefined && isCopulaTail(token) ? beforeTail(tokens, at - 1) : at;
};

const copulaBefore = (tokens: readonly Token[], end: number): boolean => isCopula(tokens[beforeTail(tokens, end - 1)]);

const isComma = (token: Token | undefined): boolean => COMMA.has(token?.surface ?? "");

/** A noun of its own, not a nominaliser (こと, の, ところ) that only turns the clause before it into a noun. */
const isOwnNoun = (token: Token | undefined): boolean => NOMINAL.has(token?.pos ?? "") && token?.features?.["NounType"] !== "Dependent";

const isParticle = (token: Token, surface: string): boolean => token.surface === surface && token.pos === "ADP";

/** A word that stands as a noun only after の: ほとんど and 多く in これらの処理のほとんどは are a part of what the の phrase names. */
const isNarrowedPart = (tokens: readonly Token[], at: number): boolean =>
  (tokens[at]?.pos === "ADV" || tokens[at]?.features?.["Adverbial"] === "Yes") && tokens[at - 1]?.surface === "の" && tokens[at - 1]?.pos === "ADP";

/** The word before at heads a subject of its own: a noun (法律は), or a part a の phrase narrows (処理のほとんどは). */
const headsSubject = (tokens: readonly Token[], at: number): boolean => isOwnNoun(tokens[at - 1]) || isNarrowedPart(tokens, at - 1);

/** は on a compound particle after a noun of its own (販売については, 販売に関しては): a topic of its own, as 販売は is. */
const isPhraseTopicAt = (tokens: readonly Token[], at: number, phraseParticles: readonly string[]): boolean => {
  const particle = tokens[at - 1];
  return particle?.pos === "ADP" && phraseParticles.includes(particle.surface) && isOwnNoun(tokens[at - 2]);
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
const lastOwnSubject = (tokens: readonly Token[], last: number, phraseParticles: readonly string[]): number => {
  const lastComma = tokens.findLastIndex((token, at) => at < last && isComma(token));
  return tokens.findLastIndex((_, at) => at < last && isOwnSubjectAt(tokens, at, lastComma, phraseParticles));
};

/** The words of the clause after a comma at from, up to the next clause stopped by a comma, or the sentence's last word. */
const nextClause = (tokens: readonly Token[], from: number, last: number): readonly Token[] => {
  const stop = tokens.findIndex((token, at) => at > from && at < last && isComma(token) && PREDICATE.has(tokens[at - 1]?.pos ?? ""));
  return tokens.slice(from + 1, stop === -1 ? last : stop);
};

/** であって that narrows a class to a head noun after it (失業者であって、支援の必要がある者の…): the topic's predicate is still to come. */
const narrowsToHead = (tokens: readonly Token[], comma: number, last: number): boolean =>
  nextClause(tokens, comma, last).some((token, at, clause) => token.pos === "NOUN" && RESTRICTED_HEADS.has(token.surface) && clause[at + 1]?.surface !== "は");

/** A copula with が or て and a comma (〜ではありませんが、, 〜でございますが、, 〜であって、 that does not narrow to a head noun). */
const closesCopula = (tokens: readonly Token[], at: number, last: number): boolean => {
  const token = tokens[at];
  if (token?.pos !== "SCONJ" || (token.surface !== "が" && token.surface !== "て")) return false;
  if (!isComma(tokens[at + 1]) || !copulaBefore(tokens, at)) return false;
  return token.surface === "が" || !narrowsToHead(tokens, at + 1, last);
};

/** A quotation the sentence reports in the passive (〜だと言われているが), whose topic is inside the quotation. */
const closesReport = (tokens: readonly Token[], at: number): boolean => {
  const token = tokens[at];
  return token?.surface === "と" && token.pos === "ADP" && REPORTING.has(tokens[at + 1]?.lemma ?? "") && tokens[at + 2]?.features?.["Voice"] === "Pass";
};

/** A clause the topic's predicate closes for certain. */
const closesSurely = (tokens: readonly Token[], at: number, last: number): boolean => closesCopula(tokens, at, last) || closesReport(tokens, at);

/** 〜にあるところ、 / 〜したところ、: a clause the nominaliser ところ closes after a predicate. */
const closesWithTokoro = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.surface === "ところ" && tokens[at]?.features?.["NounType"] === "Dependent" && PREDICATE.has(tokens[at - 1]?.pos ?? "");

/** 〜であるならば、: a copula's conditional. */
const closesWithCondition = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.surface === "ば" && tokens[at]?.pos === "SCONJ" && tokens[at - 1]?.surface === "なら" && tokens[at - 1]?.lemma === "だ";

/** Whether a new topic of its own (ゴーシュは) stands after at, before the sentence's last word. */
const newTopicAfter = (tokens: readonly Token[], at: number, last: number): boolean =>
  tokens.some((token, index) => index > at && index < last && isParticle(token, "は") && isOwnNoun(tokens[index - 1]));

/**
 * それは…水車小屋で、ゴーシュは…: a noun and the copula's continuing で that end the topic's first clause, with no comma between
 * them, and a new topic after. Past a comma (お梶は、火のような瞳で、 / 〜ましたが、…相手に無断で、) a noun with で is more often a
 * manner or a means, and so it is before a mere が (本件を電子メールで、相手方が指定した担当者に説明する).
 */
const closesFirstClauseWithNoun = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  tokens[at]?.surface === "で" &&
  isCopula(tokens[at]) &&
  isOwnNoun(tokens[at - 1]) &&
  isComma(tokens[at + 1]) &&
  !tokens.slice(topic + 1, at).some(isComma) &&
  newTopicAfter(tokens, at + 1, last);

/** 〜の積上げであり、: the copula's continuing あり after で, and a comma. */
const isCopulaContinuing = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.surface === "あり" && tokens[at]?.lemma === "ある" && tokens[at - 1]?.surface === "で" && isCopula(tokens[at - 1]) && isComma(tokens[at + 1]);

/** The sentence ends on a copula (〜ものではありません, 〜ということです) or on ある after が (〜する必要があります). */
const endsOnCopulaOrBeing = (tokens: readonly Token[], last: number): boolean => {
  const head = beforeTail(tokens, last);
  const token = tokens[head];
  return isCopula(token) || (token !== undefined && isParticle(token, "が") && tokens[head + 1]?.lemma === "ある");
};

/** A が on a noun, a nominaliser too (感染するものが増えている), past at and past the last comma: the final predicate's subject. */
const finalGaAfter = (tokens: readonly Token[], at: number, last: number): boolean => {
  const lastComma = tokens.findLastIndex((token, index) => index < last && isComma(token));
  return tokens.some((token, index) => index > Math.max(at, lastComma) && index < last && isParticle(token, "が") && NOMINAL.has(tokens[index - 1]?.pos ?? ""));
};

/** The sentence ends on a noun and a copula, and a が straight before the noun is its subject (〜を図ることが必要である), past at. */
const predicateNounTakesGa = (tokens: readonly Token[], at: number, last: number): boolean => {
  const copula = beforeTail(tokens, last);
  const ga = tokens[copula - 2];
  return (
    copula - 2 > at &&
    isCopula(tokens[copula]) &&
    isOwnNoun(tokens[copula - 1]) &&
    ga !== undefined &&
    isParticle(ga, "が") &&
    NOMINAL.has(tokens[copula - 3]?.pos ?? "")
  );
};

/** A topic on the nominaliser こと after a predicate (公表することは): an act made a noun. */
const isActTopic = (tokens: readonly Token[], topic: number): boolean =>
  tokens[topic - 1]?.surface === "こと" && tokens[topic - 1]?.pos === "NOUN" && PREDICATE.has(tokens[topic - 2]?.pos ?? "");

/**
 * The sentence ends on a copula, and an act made a noun with が or も past at and past the last comma is what it is said of
 * (〜支援を行うことも重要な役割であります, 〜を図ることが極めて重要である).
 */
const finalCopulaTakesAct = (tokens: readonly Token[], at: number, last: number): boolean => {
  const lastComma = tokens.findLastIndex((token, index) => index < last && isComma(token));
  return (
    isCopula(tokens[beforeTail(tokens, last)]) &&
    tokens.some(
      (token, index) => index > Math.max(at, lastComma) && index < last && (isParticle(token, "が") || isParticle(token, "も")) && isActTopic(tokens, index),
    )
  );
};

/**
 * 収益は、…の積上げであり、…ストック型が主要を占めております: the copula's continuing form closes the topic's clause when a new
 * topic follows, or a subject of its own (が, a clause made a noun too: 〜することが求められている) whose predicate is not again a
 * copula or ある, or the subject of the final copula's noun (〜を図ることが必要である, 〜を行うことも重要な役割である). 信頼型は、…ものであり、…ものではありません
 * and これは…リンクであり、ユーザーが…ということです say two things of the same topic. With another topic between the topic and it
 * (復興は、…進んでいる一方で、…状況は様々であり、), the copula is that topic's, not the first one's. A が there (〜ことは、パレスチナが
 * …共存することであり、) is inside a clause the topic's own predicate takes, and does not count. An act made a noun as the topic
 * (育成することは重要であり、…影響を及ぼす可能性があります) is what the copula judges; a subject of its own after it takes the rest,
 * whatever the sentence ends on.
 */
const closesWithCopulaContinuing = (tokens: readonly Token[], topic: number, at: number, last: number, subject: number): boolean =>
  isCopulaContinuing(tokens, at) &&
  !newTopicAfter(tokens, topic, at) &&
  (newTopicAfter(tokens, at + 1, last) ||
    ((subject > at || finalGaAfter(tokens, at, last)) && (!endsOnCopulaOrBeing(tokens, last) || isActTopic(tokens, topic))) ||
    predicateNounTakesGa(tokens, at, last) ||
    finalCopulaTakesAct(tokens, at, last));

/** The passive auxiliary (予想され, 求められ). */
const PASSIVE_AUX = new Set(["れる", "られる"]);

/**
 * A passive in its continuing form before a comma (減少することが予想され、): the auxiliary's form differs from the dictionary
 * one. An active verb there (取引を広げ、) more often goes on about the same topic, whatever topic follows.
 */
const isContinuingPassive = (tokens: readonly Token[], at: number): boolean => {
  const token = tokens[at];
  return token?.pos === "AUX" && isComma(tokens[at + 1]) && token.lemma !== undefined && PASSIVE_AUX.has(token.lemma) && token.surface !== token.lemma;
};

/** A new topic on a noun of its own that does not set the time or the case (議論は, not 今後は), after at and before the last word. */
const ownTopicAfter = (tokens: readonly Token[], at: number, last: number): boolean =>
  tokens.some(
    (token, index) =>
      index > at && index < last && isParticle(token, "は") && isOwnNoun(tokens[index - 1]) && tokens[index - 1]?.features?.["Adverbial"] !== "Yes",
  );

/** A が on a noun of its own in the clause that ends at at, after the comma before it (支部が置かれ): that clause's own subject. */
const ownGaInClause = (tokens: readonly Token[], topic: number, at: number): boolean => {
  const comma = tokens.findLastIndex((token, index) => index > topic && index < at && isComma(token));
  return tokens.some((token, index) => index > Math.max(topic, comma) && index < at && isParticle(token, "が") && isOwnNoun(tokens[index - 1]));
};

/**
 * 入学者数は、…減少することが予想され、…の議論は避けることができない状況にあります: a passive's continuing form and a comma close
 * the topic's clause when a new topic of its own takes the rest of the sentence and no other topic stands between. A setting
 * after it (〜と見込まれ、今後は…) frames the same topic's next clause, and does not count. A passive with a noun of its own as
 * its subject (労働組合は…と称し、支部が置かれ、…所属しております) is said of that noun, and the topic goes on.
 */
const closesWithContinuingPassive = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  isContinuingPassive(tokens, at) && !newTopicAfter(tokens, topic, at) && !ownGaInClause(tokens, topic, at) && ownTopicAfter(tokens, at + 1, last);

/** The conjunctions that give a reason (から, ので). */
const REASONS = new Set(["から", "ので"]);

/**
 * それは…いただけるものですから、今、私たちは…: a copula's reason and a comma close the topic's clause when a new topic of its
 * own takes the rest of the sentence and no other topic stands between. 今後は after it sets the time of the same topic's
 * next clause, and does not count.
 */
const closesWithCopulaReason = (tokens: readonly Token[], topic: number, at: number, last: number): boolean => {
  const token = tokens[at];
  return (
    token?.pos === "SCONJ" &&
    REASONS.has(token.surface) &&
    isComma(tokens[at + 1]) &&
    copulaBefore(tokens, at) &&
    !newTopicAfter(tokens, topic, at) &&
    ownTopicAfter(tokens, at + 1, last)
  );
};

/**
 * 〜する想定のため: a clause, a noun it ends on, and の before ため, the copula's attributive form (想定であるため). A bare noun
 * before のため (安全管理のため) is more often a purpose, which the topic's own predicate still follows.
 */
const clauseNounBeforeTame = (tokens: readonly Token[], at: number): boolean => {
  const before = tokens[at - 1];
  const clauseEnd = tokens[at - 3];
  const endsClause = clauseEnd?.pos === "VERB" || (clauseEnd?.pos === "AUX" && clauseEnd.lemma !== "だ");
  return before !== undefined && isParticle(before, "の") && isOwnNoun(tokens[at - 2]) && endsClause;
};

/**
 * A clause that may close the topic's predicate, when a new subject follows, each stopped by a comma: a copula after ない or
 * ため (〜ではなく、, 〜であるため、, 〜の想定のため、), a copula's condition (〜であるならば、), ところ (〜にあるところ、), and a
 * continuing verb (〜を続けており、).
 */
const closesIfNewSubject = (tokens: readonly Token[], at: number): boolean => {
  const token = tokens[at];
  if (!isComma(tokens[at + 1])) return false;
  if (token?.surface === "ため") return copulaBefore(tokens, at) || clauseNounBeforeTame(tokens, at);
  if (token?.lemma === "ない") return copulaBefore(tokens, at);
  if (closesWithTokoro(tokens, at) || closesWithCondition(tokens, at)) return true;
  return token?.pos === "VERB" && token.lemma === "おる" && token.features?.["Bound"] === "Yes";
};

/** Verbs of receiving a favour (〜していただく, 〜してもらう): their doer is the one asked, not the speaker. */
const BENEFACTIVE = new Set(["いただく", "いただける", "くださる", "もらう", "もらえる"]);

/** The forms that make a favour a request or a hope: 〜いただけると, 〜いただければ, 〜いただきたい. The tagger reads と as either. */
const isRequestForm = (token: Token | undefined): boolean =>
  ((token?.pos === "SCONJ" || token?.pos === "ADP") && (token.surface === "と" || token.surface === "ば")) || (token?.pos === "AUX" && token.lemma === "たい");

/**
 * 〜を示していただけると…つながるのではないか: past at, the speaker asks for a favour. What follows is the speaker's request, so a
 * clause that may close the topic's predicate does close it, though no subject of its own is spelt out.
 */
const requestAfter = (tokens: readonly Token[], at: number, last: number): boolean =>
  tokens.some((token, index) => index > at && index < last && BENEFACTIVE.has(token.lemma ?? "") && isRequestForm(tokens[index + 1]));

/** The words a document's language gives for the shapes below (lang-ja's lexicons). Without them, only the shapes that need none. */
export type TopicClauseWords = {
  /** Words that end a clause right after its predicate (ことから, つつ, としても): the topic-clause-close lexicon. */
  readonly closers: readonly string[];
  /** Nouns that は makes an adverb of (最後は, in the end): the topic-adverb lexicon. Such a は is no topic. */
  readonly adverbs?: readonly string[];
  /** Compound particles a topic stands on (について, に関して): the topic-phrase-particle lexicon. */
  readonly phraseParticles?: readonly string[];
};

const NO_WORDS: TopicClauseWords = { closers: [] };

/** The first of the words that spell text when they end at at (こと + から for ことから), or -1 when no run of words does. */
const wordsStart = (tokens: readonly Token[], at: number, text: string, spelled = ""): number => {
  const token = tokens[at];
  if (token === undefined) return -1;
  const joined = token.surface + spelled;
  if (joined === text) return at;
  return joined.length < text.length && text.endsWith(joined) ? wordsStart(tokens, at - 1, text, joined) : -1;
};

/** Whether another subject (が or は on a noun, or on a clause made a noun: 行うことは) stands between from and to. */
const subjectBetween = (tokens: readonly Token[], from: number, to: number): boolean =>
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
const isPoliteGa = (tokens: readonly Token[], at: number): boolean => {
  if (tokens[at]?.surface !== "が" || tokens[at]?.pos !== "SCONJ") return false;
  return POLITE_TAILS.some((tail) => endsPolite(tokens, at, tail)) || endsPoliteCopula(tokens, at);
};

/** A topic on a noun that sets the time or the case (普及以前は, 決定後は): it frames a clause, not the whole sentence. */
const isSettingTopic = (tokens: readonly Token[], topic: number): boolean => tokens[topic - 1]?.features?.["Adverbial"] === "Yes";

/** A new topic on a noun after at, before the last word, bare or on に or で (プログラムには, 国内では). */
const frameTopicAfter = (tokens: readonly Token[], at: number, last: number): boolean =>
  tokens.some((token, index) => {
    if (index <= at || index >= last || !isParticle(token, "は")) return false;
    const head = tokens[index - 1]?.surface === "に" || tokens[index - 1]?.surface === "で" ? index - 2 : index - 1;
    return isOwnNoun(tokens[head]);
  });

/** A word of a name (赤澤, 大臣), not a noun that sets the time or the case (今後, 当日). */
const isNameWord = (token: Token): boolean => NOMINAL.has(token.pos) && token.features?.["Adverbial"] !== "Yes";

/** A prefix bound to the noun after it (本事業, 同社, 各部): the tagger reads it as a bound adjective. */
const isNounPrefix = (token: Token | undefined): boolean => token?.pos === "ADJ" && token.features?.["Bound"] === "Yes";

/**
 * 石破総理大臣は…明らかにしましたが、赤澤大臣は…どう考えているか / 〜しておりますが、本事業は、…: a noun (a prefix may stand before
 * it) and は straight after the comma is a topic of its own that the rest of the sentence is said of, when no subject of its own
 * (が) follows it. A phrase before は (〜した行為は) is not one.
 */
const newNameTopicRunsToEnd = (tokens: readonly Token[], comma: number, last: number, subject: number): boolean => {
  const start = isNounPrefix(tokens[comma + 1]) ? comma + 2 : comma + 1;
  const topic = tokens.findIndex((token, index) => index >= start && !isNameWord(token));
  const wa = tokens[topic];
  return topic > start && wa !== undefined && isParticle(wa, "は") && subject <= topic;
};

/**
 * 当社は…を営んでおりますが、…の重要性が乏しいため、…の記載は行っておりません: after 〜ますが、 the words up to the next comma
 * say something of a subject of their own (が) and a new topic (bare, or on に or で: 〜プログラムには) takes what comes after
 * that subject, so the predicate before が was the topic's, when no other subject stands between the topic and it
 * (需要の停滞がありましたが is not). A clause with no subject of its own there is read to the end, unless a name stands as a new
 * topic straight after the comma (〜ましたが、B大臣は…), or the topic is an act made a noun (つまびらかにすることは差し控えますが、…):
 * what is said of an act ends there, and the rest is the speaker's. A topic that sets the time or the case (普及以前は、決定後は)
 * frames only its clause: when a subject of its own follows the comma, its clause ends at 〜ますが even with a subject between.
 */
const closesWithPoliteGa = (tokens: readonly Token[], topic: number, at: number, last: number, subject: number): boolean => {
  if (!isPoliteGa(tokens, at) || !isComma(tokens[at + 1])) return false;
  if (isSettingTopic(tokens, topic)) return newTopicAfter(tokens, at + 1, last) || subject > at || finalGaAfter(tokens, at, last);
  if (subjectBetween(tokens, topic, at)) return false;
  if (isActTopic(tokens, topic) || newNameTopicRunsToEnd(tokens, at + 1, last, subject)) return true;
  const comma = tokens.findIndex((token, index) => index > at + 1 && index < last && isComma(token));
  const ga = tokens.findIndex(
    (token, index) => index > at + 1 && index < (comma === -1 ? last : comma) && isParticle(token, "が") && headsSubject(tokens, index),
  );
  return ga !== -1 && frameTopicAfter(tokens, ga, last);
};

/**
 * 学校は地域の核となることから、…: a closer after a predicate, then a comma, with no subject of its own
 * between the topic and it. That predicate is the topic's; what follows is said of something else, or by the writer. A topic set
 * off by a comma (AISIは、…連携しつつ、…行っていく) usually runs to the end, so then only a copula's closer counts (〜であることから、).
 */
const closesAfterPredicate = (tokens: readonly Token[], topic: number, at: number, words: TopicClauseWords): boolean => {
  if (!isComma(tokens[at + 1])) return false;
  return words.closers.some((connective) => {
    const start = wordsStart(tokens, at, connective);
    if (start <= topic + 1 || !PREDICATE.has(tokens[start - 1]?.pos ?? "") || subjectBetween(tokens, topic, start)) return false;
    return copulaBefore(tokens, start) || !tokens.slice(topic + 1, start).some(isComma);
  });
};

/** A mark that opens with a circled number (③): an item of a list the source ran into one line. */
const CIRCLED = /^[①-⒇❶-❿]/u;

const isBlank = (token: Token): boolean => token.surface.trim() === "";

/** 〜を向上させる ③ 次の項目: an item mark right after a predicate (spaces between are not read) ends the item before it. */
const closesWithItemMark = (tokens: readonly Token[], at: number): boolean => {
  if (!PREDICATE.has(tokens[at]?.pos ?? "")) return false;
  const next = tokens.findIndex((token, index) => index > at && !isBlank(token));
  return next !== -1 && CIRCLED.test(tokens[next]?.surface ?? "");
};

/** A copula, past or not, just before at: 日本であった, 日本だ, 日本です. */
const copulaEndsBefore = (tokens: readonly Token[], at: number): boolean => {
  const end = tokens[at - 1]?.surface === "た" && tokens[at - 1]?.pos === "AUX" ? at - 1 : at;
  const before = tokens[end - 1];
  return copulaBefore(tokens, end) || (before?.surface === "だ" && before.lemma === "だ");
};

/** The nominaliser の a cleft's topic stands on (来てほしいのは). */
const isCleftTopic = (tokens: readonly Token[], topic: number): boolean =>
  tokens[topic - 1]?.surface === "の" && tokens[topic - 1]?.features?.["NounType"] === "Dependent";

/**
 * 来てほしいのは…日本であったというような調査の結果、…: a cleft whose focus the copula names, with no subject of its own between,
 * inside a clause that という makes a noun's content, and that noun phrase ends at a comma. The cleft is said within the
 * phrase; the rest of the sentence is about something else. という followed by a comma (〜であるという、…考えです) goes on.
 */
const closesCleftInNounPhrase = (tokens: readonly Token[], topic: number, at: number, last: number): boolean => {
  if (tokens[at]?.surface !== "という" || !isCleftTopic(tokens, topic) || !copulaEndsBefore(tokens, at)) return false;
  if (subjectBetween(tokens, topic, at)) return false;
  const comma = tokens.findIndex((token, index) => index > at && index < last && isComma(token));
  return comma > at + 1 && isOwnNoun(tokens[comma - 1]);
};

/**
 * 食の大部分は家庭が担っているという実態を踏まえれば、食に関する指導は、…: a topic inside a clause that という makes a noun's
 * content, with no comma between, and a new topic of its own after the comma that ends that noun's phrase. The topic is said
 * within the phrase; the new topic takes the rest of the sentence. Without a new topic (本書は…という問題を扱い、…) the noun
 * phrase is more often what the topic's own predicate takes.
 */
const closesTopicInNounClause = (tokens: readonly Token[], topic: number, at: number, last: number): boolean => {
  if (tokens[at]?.surface !== "という" || !PREDICATE.has(tokens[at - 1]?.pos ?? "") || !isOwnNoun(tokens[at + 1])) return false;
  if (tokens.slice(topic + 1, at).some(isComma)) return false;
  const comma = tokens.findIndex((token, index) => index > at && index < last && isComma(token));
  return comma !== -1 && ownTopicAfter(tokens, comma, last);
};

/**
 * The index of the word that ends the topic's own clause, between the topic and the sentence's last word, or undefined when the
 * topic's predicate is the one the sentence ends on.
 */
export const topicClauseEnd = (tokens: readonly Token[], topic: number, last: number, words: TopicClauseWords = NO_WORDS): number | undefined => {
  const subject = lastOwnSubject(tokens, last, words.phraseParticles ?? []);
  const closes = (at: number): boolean =>
    closesSurely(tokens, at, last) ||
    (closesIfNewSubject(tokens, at) && (subject > at || requestAfter(tokens, at, last))) ||
    closesWithCopulaContinuing(tokens, topic, at, last, subject) ||
    closesWithContinuingPassive(tokens, topic, at, last) ||
    closesWithCopulaReason(tokens, topic, at, last) ||
    closesFirstClauseWithNoun(tokens, topic, at, last) ||
    closesWithPoliteGa(tokens, topic, at, last, subject) ||
    closesAfterPredicate(tokens, topic, at, words) ||
    closesWithItemMark(tokens, at) ||
    closesCleftInNounPhrase(tokens, topic, at, last) ||
    closesTopicInNounClause(tokens, topic, at, last);
  const end = tokens.findIndex((_, at) => at > topic && at < last && closes(at));
  return end === -1 ? undefined : end;
};
