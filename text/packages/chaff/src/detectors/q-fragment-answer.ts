import type { Detector, Finding, Paragraph, ProseDocument, Sentence, Token } from "../plugin.ts";

/** 答えが断片と言える語の数の上限（No. / Not accounts. / Not really.）。 */
const MAX_FRAGMENT_WORDS = 4;
/** 名詞だけの問い（The result? / The catch?）の語の数の上限。 */
const MAX_NOUN_QUESTION_WORDS = 3;

/** 語のすぐ後ろの疑問符。コードを覆った空白や記号の後ろの「?」は問いではない。 */
const QUESTION_END = /[\p{L}\p{N}"”'’)]\s*[?？]\s*$/u;
const WORD = /^\p{L}/u;
/** 括弧や引用符で始まる答え（(Grades K-4)）は、問いへの答えではなく注記か引用。 */
const ASIDE_OPEN = /^\s*[([{"“'‘]/u;
/** 品詞の読みが短縮形を一語にしたとき（You're / That's）にも、動詞を持つ文と見る。 */
const CONTRACTED_VERB = /['’](re|s|m|ve|ll|d)$/iu;

/** 記号でない語。括弧と引用符は解析器が X（その他）に読むので、それも外す。 */
const NOT_WORDS = new Set(["PUNCT", "SYM", "X"]);
const wordsOf = (sentence: Sentence): readonly Token[] => (sentence.tokens ?? []).filter((token) => !NOT_WORDS.has(token.pos));

const hasVerb = (words: readonly Token[]): boolean => words.some((token) => token.pos === "VERB" || token.pos === "AUX" || CONTRACTED_VERB.test(token.surface));

const isQuestion = (sentence: Sentence): boolean => QUESTION_END.test(sentence.text);

/** 動詞の無い、数語の答え（No. / Fair. / Not accounts.）。 */
export const isFragment = (sentence: Sentence): boolean => {
  const words = wordsOf(sentence);
  const fragmentSized = words.length > 0 && words.length <= MAX_FRAGMENT_WORDS && words.every((token) => WORD.test(token.surface));
  return fragmentSized && !hasVerb(words) && !isQuestion(sentence) && !ASIDE_OPEN.test(sentence.text);
};

/** 限定詞で始まる、動詞の無い短い問い（The result? / Our fix?）。 */
export const isNounQuestion = (sentence: Sentence): boolean => {
  const words = wordsOf(sentence);
  return isQuestion(sentence) && words.length <= MAX_NOUN_QUESTION_WORDS && words[0]?.pos === "DET" && !hasVerb(words);
};

/** 日本語の問いの字数の上限（費用は？／一番の違いは？）。長い問いは読み手への本当の問いかけ。 */
const MAX_JA_QUESTION_CHARS = 15;
/** 日本語の答えの字数の上限（無料。／たったの三秒です。）。 */
const MAX_JA_FRAGMENT_CHARS = 10;
/** 体言に付けてよい語：です・だ（でした・だった）の繋ぎと、「たったの」の「の」。は・が の付く答えは述べた文。 */
const JA_COPULAS = new Set(["です", "だ", "た"]);
const JA_LINKS = new Set(["の"]);
/** 答えを閉じる体言。 */
const JA_NOUNS = new Set(["NOUN", "PROPN", "NUM", "PRON"]);
/** 体言の前に置ける語：副詞（たった・もちろん）と、体言を修飾する形容詞（速さ の 速、安い店 の 安い）。 */
const JA_MODIFIERS = new Set(["ADV", "ADJ"]);

const charsOf = (words: readonly Token[]): number => words.reduce((sum, token) => sum + [...token.surface].length, 0);

const isJaQuestion = (sentence: Sentence): boolean => isQuestion(sentence) && charsOf(wordsOf(sentence)) <= MAX_JA_QUESTION_CHARS;

const isJaFragmentWord = (token: Token): boolean =>
  JA_NOUNS.has(token.pos) ||
  JA_MODIFIERS.has(token.pos) ||
  (token.pos === "AUX" && JA_COPULAS.has(token.lemma ?? token.surface)) ||
  (token.pos === "ADP" && JA_LINKS.has(token.surface));

/** 動詞の無い、体言で終わるか 体言＋です の短い答え（無料。／速さです。／上々でした。）。 */
export const isJaFragment = (sentence: Sentence): boolean => {
  const words = wordsOf(sentence);
  const head = words.filter((token) => token.pos !== "AUX");
  return (
    head.length > 0 &&
    JA_NOUNS.has(head.at(-1)?.pos ?? "") &&
    charsOf(words) <= MAX_JA_FRAGMENT_CHARS &&
    words.every(isJaFragmentWord) &&
    !isQuestion(sentence) &&
    !ASIDE_OPEN.test(sentence.text)
  );
};

/** 問いと、すぐ後ろでそれに答える断片。 */
export type AnsweredQuestion = { readonly question: Sentence; readonly answer: Sentence };

const answersEn = (question: Sentence, answer: Sentence): boolean =>
  isQuestion(question) && (isFragment(answer) || (isNounQuestion(question) && !isQuestion(answer)));

const answersJa = (question: Sentence, answer: Sentence): boolean => isJaQuestion(question) && isJaFragment(answer);

const answeredIn =
  (answers: (question: Sentence, answer: Sentence) => boolean) =>
  (paragraph: Paragraph): AnsweredQuestion[] =>
    paragraph.sentences.flatMap((question, index) => {
      const answer = paragraph.sentences[index + 1];
      if (answer === undefined || question.embeddedLanguage !== undefined || answer.embeddedLanguage !== undefined) return [];
      return answers(question, answer) ? [{ question, answer }] : [];
    });

/** 書き手が自分で問い、同じ段落のすぐ後ろで断片で答えた所（Is it perfect? No.／費用は？ 無料です。）。 */
export const answeredQuestions = (doc: ProseDocument): AnsweredQuestion[] => doc.paragraphs.flatMap(answeredIn(doc.language === "ja" ? answersJa : answersEn));

const findingOf = (found: AnsweredQuestion, count: number, limit: number): Finding => ({
  rule: "",
  severity: "info",
  line: 0,
  column: 0,
  quote: `${found.question.text.trim()} ${found.answer.text.trim()}`,
  values: { matched: found.answer.text.trim(), count, limit, offset: found.question.span.start },
});

/** 自問して断片で答える所の数。一つは語り口で、limit 個から言う。 */
export const qFragmentAnswer: Detector = (doc, options): Finding[] => {
  const found = answeredQuestions(doc);
  return found.length < options.limit ? [] : found.map((entry) => findingOf(entry, found.length, options.limit));
};
