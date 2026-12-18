// Where a line or a quotation shows a kanji run to be a name: an addressee's line, a byline, the title of a notice in quotes, the blank of
// a form. Pure.
import { quotedSpans } from "../quoted-span.ts";
import { bracketNames, holdsQuotedName } from "./kanji-name-edge.ts";

/** The rest of the line after the run [start, end), when the run opens its line (an addressee's line); undefined when it does not. */
export const restOfLine = (text: string, start: number, end: number): string | undefined => {
  if (text.slice(text.lastIndexOf("\n", start - 1) + 1, start).trim() !== "") return undefined;
  const lineEnd = text.indexOf("\n", end);
  return text.slice(end, lineEnd < 0 ? text.length : lineEnd);
};

/** A colon, then a person's name with its reading in kana, and nothing after it (：福島幸宏（ふくしまゆきひろ）). */
const PERSON_WITH_READING =
  /[：:][\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana} \u3000]{2,16}[（(][\p{Script=Hiragana}\p{Script=Katakana}ー・ \u3000]{2,30}[）)]$/u;

/** Whether the run opens a byline: the author's affiliation, then the name and its reading. The rest of the line holds no sentence. */
export const opensByline = (text: string, start: number, end: number): boolean => {
  const rest = restOfLine(text, start, end)?.trim();
  return rest !== undefined && !rest.includes("。") && PERSON_WITH_READING.test(rest);
};

/** The blanks of a form's sample, right after the run (弁理士法人□□□□). */
const FORM_BLANK = /^(?:□{2,}|○{2,}|〇{2,}|×{2,}|＿{2,}|_{2,})/u;
export const fillsFormEntry = (next: string): boolean => FORM_BLANK.test(next);

/** A quotation of kanji and figures only, with no kana to make it a phrase (「最近5年間出入船舶輸出入貨物噸数価額」): a title copied as it stands. */
const KANJI_AND_FIGURES = /^[\p{Script=Han}0-9０-９]+$/u;
const inFiguredTitle = (text: string, start: number, end: number): boolean =>
  quotedSpans(text).some((span) => span.start <= start && end <= span.end && KANJI_AND_FIGURES.test(text.slice(span.start, span.end)));

/** Whether the run and a notice's closing words fill a quotation (「外国為替証拠金取引について」): the title of a page or a letter. */
export const fillsQuotedTitle = (text: string, start: number, end: number, endings: readonly string[]): boolean =>
  quotedSpans(text).some((span) => span.start === start && end < span.end && endings.includes(text.slice(end, span.end)));

/** 名前を囲む括弧。鉤括弧と、見出しや分類の名前を囲む隅付き括弧（【浪速区役所公募型比較見積】）と、欄の名前を囲む角括弧（［当事者系審判請求人］）。 */
const NAME_MARKS = { "「": "」", "『": "』", "【": "】", "［": "］" };

/**
 * 鉤括弧と隅付き括弧の中身が、この範囲（文の先頭からの位置）と、漢字も平仮名も無い語（ページ、センター）だけか（尻の丸括弧の補いは除く）。
 * 括弧でくくった名前は、書き手が 1 つの名前として示したもの（「登録業者情報検索入力ページ」）。すぐ後ろに読みの括弧を添えた連なりも同じ。
 */
const fillsQuote = (text: string, start: number, end: number): boolean =>
  quotedSpans(text, NAME_MARKS).some((span) => holdsQuotedName(text, span, start, end)) || bracketNames(text, start, end);

/** 括弧が、連なりを 1 つの名前として示しているか。 */
export const isQuotedName = (text: string, start: number, end: number, titleEndings: readonly string[]): boolean =>
  fillsQuote(text, start, end) || fillsQuotedTitle(text, start, end, titleEndings) || inFiguredTitle(text, start, end);
