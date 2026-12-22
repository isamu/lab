// A topic (〜は) that gets its own predicate in the sentence's first clause, right after it, while the rest of the sentence is
// another clause: 私の夢は…することだけど、そこへ向かう道は… The clause ends there only when its shape, or a topic or a subject of its
// own in what follows, says so; a clause with none goes on about the same topic. Pure: tokens in, yes or no out.
import type { Token } from "./plugin.ts";
import {
  PREDICATE,
  copulaBefore,
  finalGaAfter,
  headsSubject,
  isCleftTopic,
  isComma,
  isCopulaContinuing,
  isOwnNoun,
  isParticle,
  isPoliteGa,
  isSettingTopic,
  lastOwnSubject,
  newNameTopicRunsToEnd,
  newTopicAfter,
  nextClause,
  ownTopicAfter,
  subjectBetween,
} from "./topic-tokens.ts";

/** The conjunctions of contrast (だが, けど). The tagger reads each as one word. */
const CONTRASTS = new Set(["が", "けど", "けども", "けれど", "けれども"]);

/** 〜が、 / 〜けど、: a conjunction of contrast and a comma. */
const isContrast = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.pos === "SCONJ" && CONTRASTS.has(tokens[at].surface) && isComma(tokens[at + 1]);

/** The particles that quote a clause (〜があると訴える, 〜であるというふうに). */
const QUOTING = new Set(["と", "という"]);

/** A clause made a noun's content, or quoted, ends at at: a nominaliser or a quoting particle after a predicate (無いように, 得ることを, あると訴える). */
const endsInnerClause = (tokens: readonly Token[], at: number): boolean =>
  (tokens[at]?.features?.["NounType"] === "Dependent" || (tokens[at]?.pos === "ADP" && QUOTING.has(tokens[at]?.surface ?? ""))) &&
  PREDICATE.has(tokens[at - 1]?.pos ?? "");

/** A が subject between topic and at whose predicate is the one before at (必要があるが), not one of an inner clause (まとまりが無いように見えるが). */
const subjectTakesPredicate = (tokens: readonly Token[], topic: number, at: number): boolean => {
  const ga = tokens.findLastIndex((token, index) => index > topic && index < at && isParticle(token, "が") && subjectBetween(tokens, index - 1, index + 1));
  return ga !== -1 && !tokens.some((_, index) => index > ga && index < at && endsInnerClause(tokens, index));
};

/** 〜というのは, 〜といった点は: a nominaliser a quoting particle makes a noun of the clause before it. */
const isContentTopic = (clause: readonly Token[], wa: number): boolean =>
  clause[wa - 1]?.features?.["NounType"] === "Dependent" && clause[wa - 2]?.pos === "ADP" && ["という", "といった"].includes(clause[wa - 2]?.surface ?? "");

/**
 * The first は of the clause after the comma stands on a noun that does not set the time, on a cleft's の, or on a clause a
 * quoting particle makes a noun of (〜というのは): that clause has its own topic.
 */
const nextClauseHasTopic = (tokens: readonly Token[], comma: number, last: number): boolean => {
  const clause = nextClause(tokens, comma, last);
  const wa = clause.findIndex((token) => isParticle(token, "は"));
  return (
    wa > 0 &&
    (isCleftTopic(clause, wa) || isContentTopic(clause, wa) || (isOwnNoun(clause[wa - 1]) && clause[wa - 1]?.features?.["Adverbial"] !== "Yes"))
  );
};

/**
 * 私の夢は…することだけど、そこへ向かう道は…: a contrast closes the topic's clause when the very next clause has a topic of its own, and
 * neither a topic nor a subject stands between that the predicate before the contrast would be said of. Without a new topic there
 * (同誌は有力誌だったが、…対象外になった) the sentence goes on about the same one. A polite 〜ますが is left to closesWithPoliteGa.
 */
const closesWithContrast = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  isContrast(tokens, at) &&
  !isPoliteGa(tokens, at) &&
  !newTopicAfter(tokens, topic, at) &&
  !subjectTakesPredicate(tokens, topic, at) &&
  nextClauseHasTopic(tokens, at + 1, last);

/** 働いているときは…余裕があったけど、…感じがした: a topic that sets the time frames its clause only, when a subject of its own follows the contrast. */
const closesSettingWithContrast = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  isContrast(tokens, at) && isSettingTopic(tokens, topic) && (lastOwnSubject(tokens, last, []) > at || finalGaAfter(tokens, at, last));

/** A noun and は straight after the comma (僕は, 固定資産は): the next of the things the sentence goes through. */
const nameTopicFollows = (tokens: readonly Token[], comma: number): boolean => {
  const end = tokens.findIndex((token, index) => index > comma && !isOwnNoun(token));
  return end > comma + 1 && tokens[end] !== undefined && isParticle(tokens[end], "は");
};

/** 僕は…たり、友人は…たり、: clauses side by side, each with a topic of its own. */
const closesWithParallelTopic = (tokens: readonly Token[], topic: number, at: number): boolean =>
  tokens[at]?.surface === "たり" && isComma(tokens[at + 1]) && !newTopicAfter(tokens, topic, at) && nameTopicFollows(tokens, at + 1);

/**
 * 流動資産は…増加となり、固定資産は…増加となりました: なる says what the topic becomes, as the copula says what it is, and a noun as a new
 * topic takes the rest. Other verbs there (支部は…送付し、本部は…) more often tell one story of both.
 */
const closesWithBecoming = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  tokens[at]?.surface === "なり" &&
  tokens[at].lemma === "なる" &&
  isComma(tokens[at + 1]) &&
  !newTopicAfter(tokens, topic, at) &&
  newNameTopicRunsToEnd(tokens, at + 1, last);

/** 〜であり、…付き合いこそが…: a subject こそ singles out is the main clause's own, wherever its predicate is. */
const closesBeforeFocusedSubject = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  isCopulaContinuing(tokens, at) &&
  !newTopicAfter(tokens, topic, at) &&
  tokens.some((token, index) => index > at && index < last && isParticle(token, "が") && tokens[index - 1]?.surface === "こそ");

/** 〜であると同時に、…の多くが、…: the copula before と同時に, and a subject a comma sets off in the clause after it. */
const closesWithMeanwhile = (tokens: readonly Token[], topic: number, at: number, last: number): boolean => {
  if (tokens[at]?.surface !== "同時に" || tokens[at - 1]?.surface !== "と" || !isComma(tokens[at + 1]) || !copulaBefore(tokens, at - 1)) return false;
  const clause = nextClause(tokens, at + 1, last);
  return (
    !subjectBetween(tokens, topic, at) && clause.some((token, index) => isParticle(token, "が") && headsSubject(clause, index) && isComma(clause[index + 1]))
  );
};

/** 本人はただ楽しいからやっているだけで、仕事と違うのは…: だけ or a noun with で, no comma before it, and a cleft's topic after. */
const closesBeforeCleft = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  tokens[at]?.surface === "で" &&
  tokens[at].pos === "AUX" &&
  tokens[at - 1]?.surface === "だけ" &&
  isComma(tokens[at + 1]) &&
  !newTopicAfter(tokens, topic, at) &&
  nextClauseHasTopic(tokens, at + 1, last);

/** それは本末転倒というか、…僕は…: what the topic is called, with no comma before it, and a topic of its own after. Without one (失敗というか、…結論だった) it is still being said. */
const closesWithHedge = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  tokens[at]?.surface === "か" &&
  tokens[at - 1]?.surface === "という" &&
  isComma(tokens[at + 1]) &&
  !tokens.slice(topic + 1, at).some(isComma) &&
  !subjectBetween(tokens, topic, at) &&
  ownTopicAfter(tokens, at + 1, last);

/** 問題はないが、 / 必要はないため、: the word right after は is the topic's whole predicate. 心配はない状態 modifies a noun. */
const closesAtOnce = (tokens: readonly Token[], topic: number, at: number): boolean =>
  at === topic + 1 && tokens[at]?.lemma === "ない" && (tokens[at + 1]?.pos === "SCONJ" || tokens[at + 1]?.surface === "ため");

/** これはどういうことかというと、: the topic is asked about, and the answer is the rest of the sentence. */
const closesWithQuestion = (tokens: readonly Token[], topic: number, at: number): boolean =>
  tokens[at]?.surface === "か" &&
  tokens[at + 1]?.surface === "と" &&
  tokens[at + 2]?.lemma === "いう" &&
  !tokens.slice(topic + 1, at).some(isComma) &&
  !subjectBetween(tokens, topic, at);

/** The words from a comma (or the sentence's start) to the は at topic, as they stand. */
const topicPhrase = (tokens: readonly Token[], topic: number): string => {
  const start = tokens.slice(0, topic).findLastIndex(isComma);
  return tokens
    .slice(start + 1, topic)
    .map((token) => token.surface)
    .join("");
};

/** 写真のことは…ので、写真のことは…: the same topic stands again after the comma, so the first one's clause has ended. */
const closesBeforeSameTopic = (tokens: readonly Token[], topic: number, at: number, last: number): boolean => {
  if (!PREDICATE.has(tokens[at]?.pos ?? "") || !isComma(tokens[at + 1])) return false;
  const again = tokens.findIndex((token, index) => index > at && index < last && isParticle(token, "は"));
  return again > at + 2 && topicPhrase(tokens, again) === topicPhrase(tokens, topic) && tokens.slice(at + 2, again).every((token) => !isComma(token));
};

/** Whether the topic's first clause ends at at with its own predicate, the rest of the sentence being another clause. */
export const closesFirstPredicate = (tokens: readonly Token[], topic: number, at: number, last: number): boolean =>
  closesWithContrast(tokens, topic, at, last) ||
  closesSettingWithContrast(tokens, topic, at, last) ||
  closesWithParallelTopic(tokens, topic, at) ||
  closesWithBecoming(tokens, topic, at, last) ||
  closesBeforeFocusedSubject(tokens, topic, at, last) ||
  closesWithMeanwhile(tokens, topic, at, last) ||
  closesBeforeCleft(tokens, topic, at, last) ||
  closesWithHedge(tokens, topic, at, last) ||
  closesAtOnce(tokens, topic, at) ||
  closesWithQuestion(tokens, topic, at) ||
  closesBeforeSameTopic(tokens, topic, at, last);
