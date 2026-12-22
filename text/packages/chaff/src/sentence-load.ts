// How much one sentence asks the reader to hold at once: brackets inside brackets, clauses chained one after another, and how
// far the topic stands from the end where its predicate is. Pure: a sentence's text and tokens come in, numbers go out.
import type { Token } from "./plugin.ts";
import { topicClauseEnd, wordsStart, type TopicClauseWords } from "./topic-clause.ts";

/**
 * Opening brackets and the mark that closes each. Quotation marks that open and close with the same character are left out, and
 * so are curly braces, which prose rarely uses and code and formulas use everywhere.
 */
const BRACKETS: Readonly<Record<string, string>> = {
  "(": ")",
  "（": "）",
  "[": "]",
  "［": "］",
  "「": "」",
  "『": "』",
  "【": "】",
  "〔": "〕",
  "〈": "〉",
  "《": "》",
  "“": "”",
};

/** A closer and the same closer in the other width: a numbering marker written (1） closes the bracket it opened. */
const OTHER_WIDTH: Readonly<Record<string, string>> = { ")": "）", "）": ")", "]": "］", "］": "]" };

/** A formula written in TeX ($d^k = -\nabla f(x^k)$): its brackets are the formula's, not the sentence's. */
const FORMULA = /\$\$[^$]*\$\$|\$[^$\n]*\$/gu;

/**
 * A doubled parenthesis around text with no parenthesis inside (((居住の用に供したとき等)), （（注））): one mark written with two
 * characters, as a directive sets an article's caption, not a bracket inside a bracket.
 */
const DOUBLED_PAREN = /\(\(([^()（）]*)\)\)|（（([^()（）]*)））/gu;

const singled = (text: string): string =>
  text.replace(DOUBLED_PAREN, (_whole: string, half?: string, full?: string) => (half === undefined ? `（${full ?? ""}）` : `(${half})`));

/**
 * The deepest the brackets of a text nest: 「計画（案）」 is one, 「（注（a）を参照）」 two, plain text none. A closer with no
 * opener (the 1) of a list) is ignored, an opener never closed counts as open until the end, a closer of the other width closes
 * its opener ((1） is one), a 」 or 』 also closes what was left open inside its quotation, a doubled parenthesis ((題)) is
 * one, and formulas in $…$ are skipped.
 */
export const bracketDepth = (text: string): number => {
  // The closers still awaited, innermost last. Pushed and popped in place: copying it per character is quadratic on deep nesting.
  const awaited: string[] = [];
  const chars = [...singled(text.replace(FORMULA, " "))];
  const heads = lineHeads(chars);
  return chars.reduce((deepest, char, at) => {
    const innermost = awaited.at(-1);
    if (innermost !== undefined && (innermost === char || innermost === OTHER_WIDTH[char])) awaited.pop();
    else if (closesOverQuoted(awaited, char, chars[at + 1])) awaited.length = awaited.lastIndexOf(char);
    else if (BRACKETS[char] !== undefined && !(heads[at] === true && isReopening(char, innermost))) awaited.push(BRACKETS[char]);
    return Math.max(deepest, awaited.length);
  }, 0);
};

/**
 * A quotation closes over the openers quoted inside it: a 読み替え clause quotes half a phrase (「理事（」とあるのは「監事（」), and that
 * （ is a character of the quoted text, not a bracket the sentence goes on inside.
 */
const QUOTATION_CLOSERS: ReadonlySet<string> = new Set(["」", "』"]);

/** A closer right after the quotation that closes the opener left inside (「.（ピリオド」）) means the two closers were swapped. */
const closesOverQuoted = (awaited: readonly string[], char: string, next: string | undefined): boolean => {
  const innermost = awaited.at(-1);
  const swapped = next !== undefined && (next === innermost || OTHER_WIDTH[next] === innermost);
  return QUOTATION_CLOSERS.has(char) && awaited.includes(char) && !swapped;
};

/** The quotation marks a writer opens again at the head of a line, and the closer each still waits for. */
const REOPENED: Readonly<Record<string, string>> = { "“": "”", "「": "」", "『": "』" };

/**
 * Quoted verse, and a speech carried over paragraphs, reopen the quotation mark at the head of each line and close it once at
 * the end: the same quotation goes on.
 */
const isReopening = (char: string, innermost: string | undefined): boolean => innermost !== undefined && REOPENED[char] === innermost;

const INDENT = new Set([" ", "\t", "\u3000"]);

/** Whether each character is the first of its line after the indent (not the first of the text). */
const lineHeads = (chars: readonly string[]): boolean[] =>
  chars.reduce<{ heads: boolean[]; afterBreak: boolean }>(
    (state, char) => {
      state.heads.push(state.afterBreak && !INDENT.has(char) && char !== "\n");
      state.afterBreak = char === "\n" || (state.afterBreak && INDENT.has(char));
      return state;
    },
    { heads: [], afterBreak: false },
  ).heads;

const PREDICATE = new Set(["VERB", "ADJ", "AUX"]);
const COMMA = new Set(["、", "，"]);

/**
 * Whether the token ends a clause that the sentence then goes on from: a conjunctive particle (調べて, 報告したが, ないので), or
 * a verb or adjective stopped by a comma (内容をまとめ、). て or で before a helper verb (調べている, 読んでもらう) joins two verbs
 * into one predicate and does not end a clause.
 */
const endsClause = (token: Token, next: Token | undefined): boolean => {
  if (token.pos === "SCONJ") return next?.features?.["Bound"] !== "Yes";
  return PREDICATE.has(token.pos) && next !== undefined && COMMA.has(next.surface);
};

const TRAILING = new Set(["PUNCT", "SYM"]);

/** Parts of speech that make a stretch between commas a phrase (著者を調べ) rather than a bare item of a list (晴れ). */
const LINKING = new Set(["ADP", "SCONJ"]);
const NAME = new Set(["NOUN", "PROPN"]);
/** Fewer bare stretches than this in a row are clauses (調べて、まとめ、報告した), not a list of names. */
const MIN_LIST_ITEMS = 3;

/** The tokens between commas, each stretch in order; the commas themselves belong to none. */
const stretchesOf = (tokens: readonly Token[]): Token[][] =>
  tokens.reduce<Token[][]>(
    (stretches, token) => {
      if (COMMA.has(token.surface)) stretches.push([]);
      else stretches.at(-1)?.push(token);
      return stretches;
    },
    [[]],
  );

const isBare = (stretch: readonly Token[]): boolean => stretch.every((token) => !LINKING.has(token.pos));
const isName = (stretch: readonly Token[]): boolean =>
  stretch.some((token) => NAME.has(token.pos)) && stretch.every((token) => NAME.has(token.pos) || TRAILING.has(token.pos));

/**
 * The tokens of a list of names written with commas (快晴、晴れ、薄曇り、曇り、…): three or more stretches in a row with no particle,
 * most of them plain nouns. A word of the list the tokenizer reads as a verb (晴れ, 曇り) names a thing; it ends no clause.
 */
const listedTokens = (tokens: readonly Token[]): ReadonlySet<Token> => {
  const runs = stretchesOf(tokens).reduce<Token[][][]>(
    (acc, stretch) => {
      if (!isBare(stretch)) acc.push([]);
      else acc.at(-1)?.push(stretch);
      return acc;
    },
    [[]],
  );
  return new Set(runs.filter((run) => run.length >= MIN_LIST_ITEMS && run.filter(isName).length * 2 > run.length).flat(2));
};

const isCommaStop = (token: Token | undefined, next: Token | undefined): boolean =>
  token !== undefined && PREDICATE.has(token.pos) && COMMA.has(next?.surface ?? "");

/** The word a predicate ending at `at` is built on, past its auxiliaries (切らない is 切る, not ない). */
const headOf = (tokens: readonly Token[], at: number): number => (at > 0 && tokens[at]?.pos === "AUX" ? headOf(tokens, at - 1) : at);

/**
 * The predicate as said: its head's dictionary form with the noun a verb is written on (作成し is 作成する, not する), and its
 * auxiliaries (必須とせず says する and ず, 必須とし only する).
 */
const verbOf = (tokens: readonly Token[], at: number): string => {
  const head = headOf(tokens, at);
  const noun = tokens[head - 1];
  const words = tokens.slice(head, at + 1).map((token) => token.lemma ?? token.surface);
  return [tokens[head]?.pos === "VERB" && noun?.pos === "NOUN" ? noun.surface : "", ...words].join(" ");
};

/**
 * Whether the clause end at `at` repeats the verb of the clause end before it, both stopped by a comma (著者を調べ、所属を調べ、…):
 * the same step said of several things is one frame the reader holds once.
 */
const repeatsVerb = (tokens: readonly Token[], at: number, before: number | undefined): boolean => {
  if (before === undefined || !isCommaStop(tokens[at], tokens[at + 1]) || !isCommaStop(tokens[before], tokens[before + 1])) return false;
  return verbOf(tokens, at) === verbOf(tokens, before);
};

/** The verb a clause end at `at` stands on: before its particle (基づいて), past its auxiliaries (つきまして, おかれて). */
const verbBefore = (tokens: readonly Token[], at: number): number => headOf(tokens, tokens[at]?.pos === "SCONJ" ? at - 1 : at);

const surfaces = (tokens: readonly Token[], from: number, to: number): string =>
  tokens
    .slice(from, to + 1)
    .map((token) => token.surface)
    .join("");

/** The words from `from` up to the verb, and the verb in its dictionary form (に基づく). */
const dictionaryForm = (tokens: readonly Token[], from: number, verb: number): string => `${surfaces(tokens, from, verb - 1)}${tokens[verb]?.lemma ?? ""}`;

/** The dictionary form with the noun before the particle at `particle` (愛情を持つ), when a noun stands there. */
const withNoun = (tokens: readonly Token[], particle: number, verb: number): readonly string[] =>
  tokens[particle - 1]?.pos === "NOUN" ? [dictionaryForm(tokens, particle - 1, verb)] : [];

/**
 * The ways a phrase particle ending at `at` can be listed: the particle and the verb's dictionary form (に基づく), with the noun
 * a する verb is written on (と比較する), or as written through the clause end, through the word after it (によると), and
 * through the two words after it (にしても、), and with the noun before it (愛情を持つ: 資料を持って is a clause). None when the particle
 * follows a predicate: 行くにしても is a clause of its own.
 * After a na-adjective (its に read as PART) only the form with that word is a key (必要に応じる): 柔軟に応じて is a clause.
 */
const phraseKeys = (tokens: readonly Token[], at: number): readonly string[] => {
  const verb = verbBefore(tokens, at);
  const written = tokens[verb - 1]?.pos === "NOUN" && tokens[verb]?.lemma === "する" ? verb - 1 : verb;
  const particle = tokens[written - 1]?.pos;
  if (tokens[verb]?.pos !== "VERB") return [];
  if (particle === "PART") return tokens[written - 2]?.pos === "NOUN" ? [dictionaryForm(tokens, written - 2, verb)] : [];
  if (particle !== "ADP" || PREDICATE.has(tokens[written - 2]?.pos ?? "")) return [];
  return [
    ...withNoun(tokens, written - 1, verb),
    dictionaryForm(tokens, written - 1, verb),
    surfaces(tokens, written - 1, at),
    surfaces(tokens, written - 1, at + 1),
    surfaces(tokens, written - 1, at + 2),
  ];
};

/**
 * Whether the clause end at `at` is a particle written with a verb (に基づき, を含めて, を除き, によると): one of its keys is listed.
 * It relates the noun before it to the predicate, as について does, which the tokenizer already reads as one particle; it ends
 * no clause.
 */
const isPhraseParticle = (tokens: readonly Token[], at: number, phrases: ReadonlySet<string>): boolean =>
  phraseKeys(tokens, at).some((key) => phrases.has(key));

/**
 * Whether the て at `at` opens a prohibition (してはならない, してはいけない, してはだめだ): は, then a helper word (なら, いけ) or a
 * listed predicate (`prohibitions`: だめ). The sentence's predicate is one, said as a prohibition.
 */
const isProhibition = (tokens: readonly Token[], at: number, prohibitions: ReadonlySet<string>): boolean => {
  const predicate = predicateAfterTe(tokens, at, "は");
  return predicate !== undefined && (predicate.features?.["Bound"] === "Yes" || prohibitions.has(predicate.lemma ?? predicate.surface));
};

/**
 * Whether the て at `at` opens a permission (してもよい, しても構わない): も, then a listed predicate (`permissions`: よい, 構う). Only
 * the listed ones: a helper word after ても (しても同じだ) can still close a clause of its own, and 雨が降っても行く chains two.
 */
const isPermission = (tokens: readonly Token[], at: number, permissions: ReadonlySet<string>): boolean => {
  const predicate = predicateAfterTe(tokens, at, "も");
  return predicate !== undefined && permissions.has(predicate.lemma ?? predicate.surface);
};

/** The word after て and the particle `particle` (は in してはならない, も in してもよい), when the token at `at` is that て. */
const predicateAfterTe = (tokens: readonly Token[], at: number, particle: string): Token | undefined => {
  const next = tokens[at + 1];
  const isTe = tokens[at]?.pos === "SCONJ" && next?.pos === "ADP" && next.surface === particle;
  return isTe ? tokens[at + 2] : undefined;
};

/**
 * Whether the conjunctive particle at `at` and the helper verb after it are listed (ておる, つつある): the two verbs make one
 * predicate, as 調べている does, in a form the tokenizer does not read as a helper (待っておられる).
 */
const isListedHelper = (tokens: readonly Token[], at: number, helpers: ReadonlySet<string>): boolean => {
  const next = tokens[at + 1];
  return tokens[at]?.pos === "SCONJ" && next?.pos === "VERB" && helpers.has(`${tokens[at]?.surface ?? ""}${next.lemma ?? next.surface}`);
};

/**
 * Whether the conjunctive particle at `at` is closed by a listed copula (遅れたからです, 足りないからである): the sentence's
 * predicate says a reason, and no clause follows from it.
 */
const isClosedByCopula = (tokens: readonly Token[], at: number, copulas: ReadonlySet<string>): boolean => {
  const next = tokens[at + 1];
  return tokens[at]?.pos === "SCONJ" && next?.pos === "AUX" && copulas.has(next.lemma ?? next.surface);
};

/**
 * Whether the て at `at` is in a listed pair of verbs, written from the first verb through the word after て (読み替えて適用,
 * 読み替えて準用): the two name one act, as a statute's citation of a provision does.
 */
const isLinkedVerb = (tokens: readonly Token[], at: number, linked: ReadonlySet<string>): boolean =>
  tokens[at]?.pos === "SCONJ" && linked.has(surfaces(tokens, verbBefore(tokens, at), at + 1));

/** Where the stretch holding `at` starts: after the last punctuation before it, or at the start of the sentence. */
const stretchStart = (tokens: readonly Token[], at: number): number => tokens.slice(0, at).findLastIndex((token) => token.pos === "PUNCT") + 1;

/**
 * Whether the conjunctive particle at `at` is listed as one phrase with the word after it (送ると同時に: it says when, not if),
 * or with the words from the start of its sentence or comma (それだのに: it takes up what was said before, with no clause of
 * its own).
 */
const isConjunctivePhrase = (tokens: readonly Token[], at: number, phrases: ReadonlySet<string>): boolean =>
  tokens[at]?.pos === "SCONJ" && (phrases.has(surfaces(tokens, at, at + 1)) || phrases.has(surfaces(tokens, stretchStart(tokens, at), at)));

/**
 * Whether the particle at `at` is listed as one that joins clauses (とともに) and stands after a predicate and before a comma
 * (整備を図るとともに、): the tokenizer reads it as a case particle, but it closes the clause as 図り、 would.
 */
const isJoiningParticle = (tokens: readonly Token[], at: number, joiners: ReadonlySet<string>): boolean =>
  tokens[at]?.pos === "ADP" && joiners.has(tokens[at]?.surface ?? "") && PREDICATE.has(tokens[at - 1]?.pos ?? "") && COMMA.has(tokens[at + 1]?.surface ?? "");

const OPENING_PAREN = new Set(["(", "（"]);
const CLOSING_PAREN = new Set([")", "）"]);
const ITEM_NUMBER = /^[0-9０-９]+$/u;

/** Whether a numbering marker written in parentheses ((2), （3）) starts at `at`. */
const isItemNumberAt = (tokens: readonly Token[], at: number): boolean =>
  OPENING_PAREN.has(tokens[at]?.surface ?? "") && ITEM_NUMBER.test(tokens[at + 1]?.surface ?? "") && CLOSING_PAREN.has(tokens[at + 2]?.surface ?? "");

/** Whether the clause end at `at` is followed by a comma and a particle that takes the clause as its content (〜を公開する、という制度). */
const takenAsContent = (tokens: readonly Token[], at: number): boolean => COMMA.has(tokens[at + 1]?.surface ?? "") && tokens[at + 2]?.pos === "ADP";

/**
 * Whether the clause end at `at` closes a part of what comes next rather than chaining a clause to it: content a particle takes
 * after a comma, or an item numbered after a comma ((1)…する、(2)…) when a later item is taken that way (…する、という). Numbered
 * steps that go on to a predicate of their own ((1)…し、(2)…し、得る) still chain.
 */
const closesContent = (tokens: readonly Token[], at: number): boolean =>
  takenAsContent(tokens, at) ||
  (COMMA.has(tokens[at + 1]?.surface ?? "") && isItemNumberAt(tokens, at + 2) && tokens.some((_, later) => later > at && takenAsContent(tokens, later)));

const NOMINAL = new Set(["NOUN", "PROPN", "PRON"]);

/**
 * Whether the clause end at `at` is a predicate said in its dictionary form, taken up after a comma by a listed determiner and a
 * noun that close the sentence with a copula (確認していない、そういう状況です): the clause says what that noun is. A clause stopped
 * in the conjunctive form (延ばし、そうした案), after a particle (ので、そういう), or before a noun the sentence goes on from
 * (暮らせる、こうした社会を作る) still chains.
 */
const isResumed = (tokens: readonly Token[], at: number, resumptives: ReadonlySet<string>): boolean => {
  const after = tokens[at + 2];
  return (
    isDictionaryPredicate(tokens[at]) &&
    COMMA.has(tokens[at + 1]?.surface ?? "") &&
    after?.pos === "DET" &&
    resumptives.has(after.surface) &&
    closesOnNoun(tokens, at + 3)
  );
};

const isDictionaryPredicate = (token: Token | undefined): boolean => PREDICATE.has(token?.pos ?? "") && token?.surface === token?.lemma;

/**
 * Whether a noun stands at `at` as a predicate: only a copula follows it, up to the end of the sentence or a conjunctive particle
 * (状況です。, 状況ですけれども、). 状況を見る goes on from the noun.
 */
const closesOnNoun = (tokens: readonly Token[], at: number): boolean => {
  if (!NOMINAL.has(tokens[at]?.pos ?? "")) return false;
  const next = tokens.findIndex((token, after) => after > at && token.pos !== "AUX");
  return next === -1 || tokens[next]?.pos === "SCONJ" || tokens.slice(next).every((token) => TRAILING.has(token.pos));
};

/** Whether the clause end at `at` is a listed purpose form before a comma (間に合わせるべく、): it says what for, as 〜ため、 does. */
const isPurposeForm = (tokens: readonly Token[], at: number, purposes: ReadonlySet<string>): boolean =>
  tokens[at]?.pos === "AUX" && purposes.has(tokens[at]?.surface ?? "");

/** Whether the conjunctive particle at `at` stands right after a noun (担当者および部長): it joins nouns, not clauses. */
const joinsNouns = (tokens: readonly Token[], at: number): boolean => tokens[at]?.pos === "SCONJ" && NOMINAL.has(tokens[at - 1]?.pos ?? "");

/**
 * The listed words that end no clause: particles written with a verb (に基づく), prohibition predicates (だめ), permission
 * predicates (よい), helper verbs after a particle (ておる), copulas that close a particle (からです), pairs of verbs that
 * name one act (読み替えて適用), conjunctive particles written with the words around them (と同時に, それだのに), determiners that take
 * up a clause after a comma (そういう) and purpose forms (べく).
 */
export type ClauseWords = {
  readonly phraseParticles?: readonly string[];
  readonly prohibitions?: readonly string[];
  readonly permissions?: readonly string[];
  readonly helpers?: readonly string[];
  readonly copulas?: readonly string[];
  readonly linkedVerbs?: readonly string[];
  readonly conjunctivePhrases?: readonly string[];
  readonly joiningParticles?: readonly string[];
  readonly resumptives?: readonly string[];
  readonly purposes?: readonly string[];
};

/**
 * The number of clauses the tokens chain: one more than the clause ends before the last word. A sentence of one predicate is
 * one, and a sentence that ends on a particle (返信して。) has not chained another clause by it. A word in a list of names, a
 * verb repeated clause after clause, a particle written with a verb (に基づく), the て of a prohibition (してはならない) or a
 * permission (してもよい), a particle before a listed helper verb (ておる) and a particle closed by a copula (からです) the て of a
 * listed pair of verbs (読み替えて適用), a listed conjunctive phrase (と同時に, それだのに), a clause that という or a numbered item takes after
 * a comma, a clause a listed determiner takes up after a comma (延ばす、そういう案です), a listed purpose form (すべく), and a particle after
 * a noun end none.
 */
export const clauseCount = (tokens: readonly Token[], words: ClauseWords = {}): number => {
  const last = tokens.findLastIndex((token) => !TRAILING.has(token.pos));
  const listed = listedTokens(tokens);
  const phrases = new Set(words.phraseParticles);
  const prohibitions = new Set(words.prohibitions);
  const permissions = new Set(words.permissions);
  const helpers = new Set(words.helpers);
  const copulas = new Set(words.copulas);
  const linked = new Set(words.linkedVerbs);
  const conjunctives = new Set(words.conjunctivePhrases);
  const joiners = new Set(words.joiningParticles);
  const resumptives = new Set(words.resumptives);
  const purposes = new Set(words.purposes);
  const isNoJoin = (at: number): boolean =>
    isProhibition(tokens, at, prohibitions) ||
    isPermission(tokens, at, permissions) ||
    isListedHelper(tokens, at, helpers) ||
    isClosedByCopula(tokens, at, copulas) ||
    isLinkedVerb(tokens, at, linked) ||
    isConjunctivePhrase(tokens, at, conjunctives) ||
    closesContent(tokens, at) ||
    isResumed(tokens, at, resumptives) ||
    isPurposeForm(tokens, at, purposes) ||
    joinsNouns(tokens, at);
  const isEnd = (token: Token, at: number): boolean =>
    at < last &&
    !listed.has(token) &&
    (endsClause(token, tokens[at + 1]) || isJoiningParticle(tokens, at, joiners)) &&
    !isPhraseParticle(tokens, at, phrases) &&
    !isNoJoin(at);
  const ends = tokens.flatMap((token, at) => (isEnd(token, at) ? [at] : []));
  return 1 + ends.filter((at, index) => !repeatsVerb(tokens, at, ends[index - 1])).length;
};

const TOPIC_BEFORE = new Set(["NOUN", "PRON", "PROPN"]);

const isTopicAt = (tokens: readonly Token[], at: number): boolean =>
  tokens[at]?.surface === "は" && tokens[at]?.pos === "ADP" && TOPIC_BEFORE.has(tokens[at - 1]?.pos ?? "");

const isAdverbial = (token: Token | undefined): boolean => token?.features?.["Adverbial"] === "Yes";

/**
 * A word that makes the adverbial noun after it a phrase of its own: a noun (翌連結会計年度以降), a prefix (大多数), a の phrase
 * (日本人の多くは), or a determiner before a noun of its own (その多くは; その日は and その時は stay settings).
 */
const narrows = (token: Token | undefined, head: Token | undefined): boolean =>
  TOPIC_BEFORE.has(token?.pos ?? "") ||
  token?.features?.["Bound"] === "Yes" ||
  (token?.surface === "の" && token.pos === "ADP") ||
  (token?.pos === "DET" && head?.features?.["NounType"] !== "Dependent");

/**
 * は on words that also stand as adverbs and nothing else (今夜は, 当日は, その日は, 午前中は): it sets when or how much the
 * sentence speaks of. A noun phrase ending in one (翌連結会計年度以降は) is a topic.
 */
const isSettingAt = (tokens: readonly Token[], at: number): boolean => {
  const before = tokens.slice(0, at).findLastIndex((token) => !isAdverbial(token));
  return before < at - 1 && !narrows(tokens[before], tokens[at - 1]);
};

/**
 * は on a listed noun standing alone (最後は, in the end; 事実上は, spelt over two words): an adverb, not a topic. 交渉の最後は is a
 * noun phrase, and a topic.
 */
const isAdverbAt = (tokens: readonly Token[], at: number, adverbs: ReadonlySet<string>): boolean =>
  [...adverbs].some((adverb) => {
    const start = wordsStart(tokens, at - 1, adverb);
    return start !== -1 && !narrows(tokens[start - 1], tokens[start]);
  });

/** The sentence's topic: the first は on a noun, past a setting (今夜は、…死ぬといふことは) when a topic of another kind follows it. -1 when none. */
const firstTopic = (tokens: readonly Token[], adverbs: ReadonlySet<string>): number => {
  const isTopic = (at: number): boolean => isTopicAt(tokens, at) && !isAdverbAt(tokens, at, adverbs);
  const first = tokens.findIndex((_, at) => isTopic(at));
  if (first === -1 || !isSettingAt(tokens, first)) return first;
  const after = tokens.findIndex((_, at) => at > first && isTopic(at) && !isSettingAt(tokens, at));
  return after === -1 ? first : after;
};

/**
 * How far the sentence's first topic (会議は, これは) stands from the end of the sentence, where Japanese puts the predicate the
 * topic belongs to, in characters of the words between them (spaces, and a link's address the document hides, are not read).
 * When the topic gets its own predicate in an earlier clause (topicClauseEnd), the distance is to that clause's end.
 * undefined when the sentence has no topic. The distance is the reader's wait: everything between has to be held before the
 * topic is said to do anything.
 */
export const topicDistance = (tokens: readonly Token[], words?: TopicClauseWords): number | undefined => {
  const topic = firstTopic(tokens, new Set(words?.adverbs ?? []));
  const last = tokens.findLastIndex((token) => !TRAILING.has(token.pos));
  if (topic === -1 || last <= topic) return undefined;
  return tokens
    .slice(topic + 1, topicClauseEnd(tokens, topic, last, words) ?? last)
    .reduce((sum, token) => sum + [...token.surface.replace(/\s/gu, "")].length, 0);
};
