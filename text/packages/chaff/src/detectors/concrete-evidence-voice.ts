import type { Token } from "../plugin.ts";

/** すぐ後ろに付いて複数にする語（私たち・私ども の たち・ども）。 */
const pluralizedBy = (next: Token | undefined, token: Token): boolean => next?.features?.["Bound"] === "Yes" && next.span.start === token.span.end;

/**
 * 一人称単数（I, my, 私）の文。書き手が自分で見聞きし、したことの記録（体験記、レビュー）で、それ自体が裏づけ。
 * 一人称複数（we, our, 私たち）は組織の主張にも使うので含めない。
 */
export const tellsFirstHand = (tokens: readonly Token[], firstPerson: readonly string[]): boolean =>
  tokens.some((token, index) => token.pos === "PRON" && firstPerson.includes(token.surface.toLowerCase()) && !pluralizedBy(tokens[index + 1], token));

/** 聞き手の行の印。インタビューの記事は、聞き手の問いを二つ続くダッシュで始める（――〜ですか？）。 */
const INTERVIEWER_MARK = /^(?:――|——|──)/u;
const QUESTION_END = /[?？]\s*$/u;

/** インタビューの聞き手の問い。この問いのある節は、答える人が自分の経験を話す節。 */
export const isInterviewerLine = (text: string): boolean => INTERVIEWER_MARK.test(text.trimStart()) && QUESTION_END.test(text);
