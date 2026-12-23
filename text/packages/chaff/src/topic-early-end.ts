// More places a topic's (〜は) own clause ends before the sentence does, each read from one mark of form: the bracket the topic
// stands in closes, the writer turns to a request, the same topic is said again. Pure: tokens in, yes or no out.
import type { Token } from "./plugin.ts";
import {
  NOMINAL,
  PREDICATE,
  isCopula,
  endsOnCopulaOrBeing,
  finalGaAfter,
  isCleftTopic,
  isComma,
  isCopulaContinuing,
  isOwnNoun,
  isParticle,
  isPoliteGa,
  newTopicAfter,
  nextClause,
  ownTopicAfter,
  subjectBetween,
  PASSIVE_AUX,
} from "./topic-tokens.ts";

const OPENING = /[([{（〔［【｛〈《]/gu;
const CLOSING = /[)\]}）〕］】｝〉》]/gu;

/** How many brackets these tokens leave open (negative: how many they close that were open before them). */
const opened = (tokens: readonly Token[]): number =>
  tokens.reduce((sum, { surface }) => sum + (surface.match(OPENING)?.length ?? 0) - (surface.match(CLOSING)?.length ?? 0), 0);

/** The topic stands inside a bracket still open before it. A closing mark with no opening one (1) of a list item) opens nothing. */
const isInBracket = (tokens: readonly Token[], topic: number): boolean =>
  tokens.slice(0, topic).reduce((depth, token) => Math.max(0, depth + opened([token])), 0) > 0;

/**
 * （傷んだ本は別の棚に移します）, （去年の分は除く。）: a topic inside a note in brackets is said within them, up to the note's full
 * stop or the closing bracket. A note with no predicate (係の人（休みの日は、当番の人）が…) is read past, as before.
 */
const closesWithItsBracket = (tokens: readonly Token[], topic: number, at: number): boolean => {
  const next = tokens[at + 1];
  if (next === undefined || (next.surface !== "。" && opened([next]) >= 0)) return false;
  const inside = tokens.slice(topic + 1, at + 1);
  const depths = inside.map((_, index) => opened(inside.slice(0, index + 1)));
  if (depths.some((depth) => depth < 0) || (depths.at(-1) ?? 0) !== 0) return false;
  return inside.some((token) => token.pos === "VERB" || token.pos === "AUX") && isInBracket(tokens, topic);
};

/** A noun and は straight after the comma (貸出は): the next topic of a row. */
const nameTopicAt = (tokens: readonly Token[], comma: number): boolean => {
  const end = tokens.findIndex((token, index) => index > comma && !isOwnNoun(token));
  return end > comma + 1 && tokens[end] !== undefined && isParticle(tokens[end], "は");
};

/** The tokens outside brackets: 三千人（前の年は二千人） is 三千人. */
const outsideBrackets = (tokens: readonly Token[]): readonly Token[] =>
  tokens.filter((token, at) => opened([token]) === 0 && opened(tokens.slice(0, at)) === 0);

/** A prefix bound to the word after it (計 in 計1億円): the tagger reads it as a bound adjective. */
const isBoundPrefix = (token: Token): boolean => token.pos === "ADJ" && token.features?.["Bound"] === "Yes";

/**
 * 来館者は三千人（…）、貸出は四万冊、…となりました: a row of topics, each with its value straight after it, a prefix may lead the
 * value (計204万円). 私は今日、 names a time, not a value.
 */
const closesWithItsValue = (tokens: readonly Token[], topic: number, at: number): boolean => {
  if (!isComma(tokens[at + 1]) || !nameTopicAt(tokens, at + 1)) return false;
  const value = outsideBrackets(tokens.slice(topic + 1, at + 1));
  const isValueWord = (token: Token, index: number): boolean =>
    NOMINAL.has(token.pos) || token.pos === "NUM" || (index === 0 && value.length > 1 && isBoundPrefix(token));
  return value.length > 0 && value.every(isValueWord) && value.at(-1)?.features?.["Adverbial"] !== "Yes";
};

/** 春の来館者は三千人となり、…一年の来館者は一万人となりました: the topic becomes one thing, and a new topic becomes another at the end. */
const closesBeforeOtherBecoming = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  tokens[at]?.surface === "なり" &&
  tokens[at].lemma === "なる" &&
  isComma(tokens[at + 1]) &&
  !subjectBetween(tokens, topic, at) &&
  ownTopicAfter(tokens, at + 1, last) &&
  tokens.slice(Math.max(at, last - 3), last + 1).some((token) => token.pos === "VERB" && token.lemma === "なる");

/** The verbs of a belief the passive reports (〜とされ, 〜と考えられ). */
const BELIEVING = new Set(["する", "考える", "言う", "思う", "見る"]);

/** 〜に広く住んでいるとされ、…群れの姿が報告されている: what is believed of the topic is said, and the final predicate has a subject of its own. */
const closesWithBelief = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  tokens[at]?.features?.["Voice"] === "Pass" &&
  tokens[at].pos === "AUX" &&
  isComma(tokens[at + 1]) &&
  BELIEVING.has(tokens[at - 1]?.lemma ?? "") &&
  tokens[at - 2]?.surface === "と" &&
  !subjectBetween(tokens, topic, at) &&
  finalGaAfter(tokens, at, last);

/** The words after a copula's では: ではない, ではありません, ではございません. */
const NEGATED = new Set(["ない", "無い", "ある", "ござる"]);

/** 北の倉庫では、 / 図書館では: the first は of the clause stands on a noun and で, with no predicate before it. 専門書ではありません is a copula. */
const placeTopicFollows = (tokens: readonly Token[], comma: number, last: number): boolean => {
  const clause = nextClause(tokens, comma, last);
  const wa = clause.findIndex((token) => isParticle(token, "は"));
  if (wa < 2 || clause[wa - 1]?.surface !== "で" || !isOwnNoun(clause[wa - 2])) return false;
  const isCopula = NEGATED.has(clause[wa + 1]?.lemma ?? "");
  return !isCopula && !clause.slice(0, wa - 1).some((token) => PREDICATE.has(token.pos));
};

/** A cleft's topic outside brackets after at (〜が重視されるのは、). */
const cleftFollows = (tokens: readonly Token[], at: number, last: number): boolean =>
  tokens.some((token, index) => index > at && index < last && isParticle(token, "は") && isCleftTopic(tokens, index) && opened(tokens.slice(at, index)) === 0);

/** が of contrast and a comma. */
const isGa = (tokens: readonly Token[], at: number): boolean => tokens[at]?.surface === "が" && tokens[at].pos === "SCONJ" && isComma(tokens[at + 1]);

/** 〜かもしれず、: the negative's continuing form and a comma. */
const isNegativeContinuing = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.surface === "ず" && tokens[at].pos === "AUX" && isComma(tokens[at + 1]);

/**
 * 〜であり、北の倉庫では、… / 〜に書き込まれるが、図書館では、… / 〜工夫であり、…大切にされるのは、…: another place, or a cleft, is the topic
 * of the rest. After 〜かもしれず、 only a cleft counts. 〜布であり、日の光との関係では…布である says two things of one topic.
 */
const closesBeforeOtherFrame = (tokens: readonly Token[], topic: number, at: number, last: number): boolean => {
  const continues = isCopulaContinuing(tokens, at);
  if (isNegativeContinuing(tokens, at) && !newTopicAfter(tokens, topic, at)) return cleftFollows(tokens, at, last);
  if ((!continues && (!isGa(tokens, at) || isPoliteGa(tokens, at))) || newTopicAfter(tokens, topic, at)) return false;
  if (continues && cleftFollows(tokens, at, last)) return true;
  return placeTopicFollows(tokens, at + 1, last) && !(continues && endsOnCopulaOrBeing(tokens, last));
};

const ACT_NOUNS = new Set(["こと", "事"]);

/** 〜を使うことは考えていないと思うが、: what is said of an act made a noun ends at the contrast, as it does at a polite 〜ますが. */
const closesActWithContrast = (tokens: readonly Token[], topic: number, at: number): boolean =>
  ACT_NOUNS.has(tokens[topic - 1]?.surface ?? "") && PREDICATE.has(tokens[topic - 2]?.pos ?? "") && isGa(tokens, at) && !subjectBetween(tokens, topic, at);

/** 〜ておりまして、: the polite 〜ており、, before a subject or a topic of its own. */
const closesWithPoliteContinuing = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  tokens[at]?.surface === "て" &&
  tokens[at - 1]?.surface === "まし" &&
  tokens[at - 2]?.lemma === "おる" &&
  isComma(tokens[at + 1]) &&
  !newTopicAfter(tokens, topic, at) &&
  (ownTopicAfter(tokens, at + 1, last) || finalGaAfter(tokens, at, last));

/** 〜ますかと: a polite question quoted as it was put to someone (次の会はいつになりますかと尋ねた). */
const isPutQuestion = (tokens: readonly Token[], at: number): boolean =>
  tokens[at - 1]?.pos === "AUX" && tokens[at - 1]?.lemma === "ます" && tokens[at + 1]?.surface === "と" && tokens[at + 1]?.pos === "ADP";

/**
 * 〜は、なぜかというと、 / 〜はどんな話だったのかというところを / 次の会はいつごろになりますかと…尋ねましたら: the topic is asked about
 * at once; a comma may stand straight after は.
 */
const closesAsQuestion = (tokens: readonly Token[], topic: number, at: number): boolean => {
  if (tokens[at]?.surface !== "か") return false;
  const asks = tokens[at + 1]?.surface === "という" || (tokens[at + 1]?.surface === "と" && tokens[at + 2]?.lemma === "いう") || isPutQuestion(tokens, at);
  return asks && !tokens.slice(topic + 2, at).some(isComma) && !subjectBetween(tokens, topic, at);
};

/** The verbs that report words said (言う, 云う). */
const SAYING = new Set(["言う", "云う", "いう"]);

const isToka = (token: Token | undefined): boolean => token?.surface === "とか" && token.pos === "CCONJ";

/**
 * これは立派な詩だとか、口調が好いとか言っても、…: the topic is inside words a list of とか reports as said, and gets its predicate
 * before the first とか, with no comma or other subject between.
 */
const closesInSaidList = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  isToka(tokens[at]) &&
  isComma(tokens[at + 1]) &&
  PREDICATE.has(tokens[at - 1]?.pos ?? "") &&
  !tokens.slice(topic + 1, at).some(isComma) &&
  !subjectBetween(tokens, topic, at) &&
  tokens.some((token, index) => index > at + 1 && index < last && isToka(token) && SAYING.has(tokens[index + 1]?.lemma ?? ""));

const QUOTE_OPEN = new Set(["「", "『"]);
const QUOTE_CLOSE = new Set(["」", "』"]);

const quoteStep = (token: Token): number => {
  if (QUOTE_OPEN.has(token.surface)) return 1;
  return QUOTE_CLOSE.has(token.surface) ? -1 : 0;
};

/** The index of the mark that closes the quotation opening at open, or -1. */
const quoteEnd = (tokens: readonly Token[], open: number): number => {
  const depths = tokens.slice(open).reduce<readonly number[]>((sums, token) => [...sums, (sums.at(-1) ?? 0) + quoteStep(token)], []);
  const closing = depths.findIndex((depth) => depth === 0);
  return closing === -1 ? -1 : open + closing;
};

/** 「協定」とあるのは「協定又は決議」と、…: a reading table, where each 〜とあるのは gets its reading, a quotation and と, at once. */
const closesWithReading = (tokens: readonly Token[], topic: number, at: number): boolean =>
  isCleftTopic(tokens, topic) &&
  QUOTE_OPEN.has(tokens[topic + 1]?.surface ?? "") &&
  tokens[at]?.surface === "と" &&
  isComma(tokens[at + 1]) &&
  quoteEnd(tokens, topic + 1) === at - 1;

const isWa = (token: Token | undefined): boolean => token !== undefined && isParticle(token, "は");

/** Where the run of nouns before the は at topic starts. */
const nameStart = (tokens: readonly Token[], topic: number): number => tokens.slice(0, topic).findLastIndex((token) => !NOMINAL.has(token.pos)) + 1;

const nameAt = (tokens: readonly Token[], topic: number): string =>
  tokens
    .slice(nameStart(tokens, topic), topic)
    .map((token) => token.surface)
    .join("");

/** 私は引っ越しが多いですから、…と聞いても、私は納得できない: the same name is the topic again after a comma, so its first clause ended at the last one before. */
const closesBeforeRestatedTopic = (tokens: readonly Token[], topic: number, at: number, last: number): boolean => {
  const endsAt = (index: number): boolean => PREDICATE.has(tokens[index]?.pos ?? "") && isComma(tokens[index + 1]);
  if (!endsAt(at)) return false;
  const name = nameAt(tokens, topic);
  const isAgain = (index: number): boolean =>
    index > at + 2 && index < last && isWa(tokens[index]) && nameAt(tokens, index) === name && isComma(tokens[nameStart(tokens, index) - 1]);
  const again = tokens.findIndex((_, index) => isAgain(index));
  return name !== "" && again !== -1 && !tokens.some((_, index) => index > at && index < again && endsAt(index));
};

const REASONS = new Set(["から", "ので"]);

/** Enough of the sentence's last words to spell any request ending (お願い申し上げます). */
const REQUEST_WORDS = 6;

/** The sentence's last words, from from on, spell one of the request endings. */
const endsOnRequest = (tokens: readonly Token[], from: number, last: number, requests: readonly string[]): boolean => {
  const ending = tokens
    .slice(Math.max(from, last - REQUEST_WORDS), last + 1)
    .map((token) => token.surface)
    .join("");
  return requests.some((request) => ending.endsWith(request));
};

/** 日程は次のとおりですので、…お知らせください: a polite reason, and the rest asks the reader to do something. The comma may be left out. */
const closesBeforeRequest = (tokens: readonly Token[], at: number, last: number, requests: readonly string[]): boolean => {
  if (tokens[at]?.pos !== "SCONJ" || !REASONS.has(tokens[at].surface)) return false;
  const before = tokens[at - 1];
  return before?.pos === "AUX" && (before.lemma === "ます" || before.lemma === "です") && endsOnRequest(tokens, at + 1, last, requests);
};

/** 〜の話で、 / 〜というもので、: a noun and the copula's continuing で before a comma. */
const isNounCopula = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.surface === "で" && isCopula(tokens[at]) && NOMINAL.has(tokens[at - 1]?.pos ?? "") && isComma(tokens[at + 1]);

/** これは…地続きの話で、…しないでほしい: the topic is said to be a noun, with no comma between, and the rest asks the reader something. */
const closesNounBeforeRequest = (tokens: readonly Token[], topic: number, at: number, last: number, requests: readonly string[]): boolean =>
  isNounCopula(tokens, at) && isOwnNoun(tokens[at - 1]) && !tokens.slice(topic + 1, at).some(isComma) && endsOnRequest(tokens, at + 1, last, requests);

/** 〜を開こうというもので、その準備は…: もの and で are a copula, not a manner, even past a comma; a new topic takes the rest. */
const closesWithThingCopula = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  isNounCopula(tokens, at) && tokens[at - 1]?.surface === "もの" && !newTopicAfter(tokens, topic, at) && newTopicAfter(tokens, at + 1, last);

const isPassive = (token: Token | undefined): boolean => token?.pos === "AUX" && PASSIVE_AUX.has(token.lemma ?? "");

/** The words a passive may end on after it: 〜られて, 〜られています, 〜られた. */
const PASSIVE_TAIL = new Set(["て", "いる", "ます", "た"]);

/** 〜ためと考えられています, 〜ためとされている: the sentence ends on a reason others believe, the passive and only its tail after it. */
const endsOnBelievedReason = (tokens: readonly Token[], last: number): boolean => {
  const passive = tokens.findLastIndex((token, index) => index <= last && isPassive(token));
  return (
    passive > 2 &&
    BELIEVING.has(tokens[passive - 1]?.lemma ?? "") &&
    tokens[passive - 2]?.surface === "と" &&
    tokens[passive - 3]?.surface === "ため" &&
    tokens.slice(passive + 1, last + 1).every((token) => PASSIVE_TAIL.has(token.lemma ?? ""))
  );
};

/** A word that ends a clause before a noun; the attributive な (細かな汚れ) only modifies it. */
const isClauseEnd = (token: Token): boolean => PREDICATE.has(token.pos) && token.surface !== "な";

/** 汚れも同じ仕組みで吸い込まれ: the clause after the comma opens on a noun of its own with も, and its predicate is a passive. */
const alsoPassiveOpens = (tokens: readonly Token[], comma: number, last: number): boolean => {
  const clause = nextClause(tokens, comma, last);
  const mo = clause.findIndex((token) => isParticle(token, "も"));
  const head = clause[mo - 1];
  const opens = mo > 0 && isOwnNoun(head) && head?.features?.["Adverbial"] !== "Yes" && !clause.slice(0, mo).some(isClauseEnd);
  return opens && isPassive(clause.at(-1));
};

/**
 * 貝は…吐き出していますが、汚れも同じ仕組みで吸い込まれ、…溜まっていくためと考えられています: after a polite 〜ますが, a noun with も is
 * what a passive is said of, and the sentence ends on the reason for it that others believe. The topic's clause ended at 〜ますが.
 * An active clause (汚れも吸い込み) or another ending (〜と見られています) may still be the topic's own.
 */
const closesBeforeAlsoPassive = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  isPoliteGa(tokens, at) &&
  isComma(tokens[at + 1]) &&
  !subjectBetween(tokens, topic, at) &&
  alsoPassiveOpens(tokens, at + 1, last) &&
  endsOnBelievedReason(tokens, last);

/** The rest of the sentence asks the reader something, after a polite reason or a noun and the copula. */
const closesBeforeAnyRequest = (tokens: readonly Token[], topic: number, at: number, last: number, requests: readonly string[]): boolean =>
  closesBeforeRequest(tokens, at, last, requests) || closesNounBeforeRequest(tokens, topic, at, last, requests);

/** Whether the topic's own clause ends at at, by one of the marks above. requests: the endings of a request to the reader (the topic-request-ending lexicon). */
export const closesEarly = (tokens: readonly Token[], topic: number, at: number, last: number, requests: readonly string[] = []): boolean =>
  closesWithItsBracket(tokens, topic, at) ||
  closesWithItsValue(tokens, topic, at) ||
  closesBeforeOtherBecoming(tokens, topic, at, last) ||
  closesWithBelief(tokens, topic, at, last) ||
  closesBeforeOtherFrame(tokens, topic, at, last) ||
  closesActWithContrast(tokens, topic, at) ||
  closesWithPoliteContinuing(tokens, topic, at, last) ||
  closesAsQuestion(tokens, topic, at) ||
  closesInSaidList(tokens, topic, at, last) ||
  closesWithReading(tokens, topic, at) ||
  closesBeforeRestatedTopic(tokens, topic, at, last) ||
  closesBeforeAnyRequest(tokens, topic, at, last, requests) ||
  closesWithThingCopula(tokens, topic, at, last) ||
  closesBeforeAlsoPassive(tokens, topic, at, last);
