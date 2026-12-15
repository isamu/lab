// 日付の書き方（2026-10-02、2026年10月2日、Oct 2, 2026）を読む。純粋な関数だけを置く。
// 月の名前と元号は言語パッケージの語彙表が渡す。年・月・日のそろった日付だけを読む（年だけ、月日だけは書き方を比べられない）。

import type { Span } from "./plugin.ts";

/** 見つけた日付 1 つ。offset は渡した文字列の中の位置、style は書き方の名前。 */
export type WrittenDate = { readonly offset: number; readonly written: string; readonly style: string };

/** 書き方を読むのに要る語。months は月の名前（January、Jan）、eras は元号（令和）。 */
export type DateWords = { readonly months: readonly string[]; readonly eras: readonly string[] };

const DIGIT = "[0-9０-９]";
/** 日付の前に来ない字。URL や版（v1.2.2026.10）の中の数を日付と読まない。 */
const NOT_AFTER = "(?<![\\w/.\\-])";

const escaped = (word: string): string => word.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

type Shape = readonly [string, RegExp];

/** 日付の後ろに来ない字。時刻の付いた日時（2026-10-02T12:00）とファイルの名前（2026-10-02.pdf）は日付の書き方ではない。 */
const NOT_BEFORE = "(?![\\w/／\\-]|\\.\\w)";

const Y = `(?<y>${DIGIT}{4})`;
const M = `(?<m>${DIGIT}{1,2})`;
const D = `(?<d>${DIGIT}{1,2})`;

/** 書き方の名前と、それを読む形。数字の組は月と日の範囲を後で確かめる。全角の数字も読む。 */
const numericShapes = (): Shape[] => [
  ["iso", new RegExp(`${NOT_AFTER}${Y}-${M}-${D}${NOT_BEFORE}`, "gu")],
  ["year-slash", new RegExp(`${NOT_AFTER}${Y}[/／]${M}[/／]${D}${NOT_BEFORE}`, "gu")],
  ["year-dot", new RegExp(`${NOT_AFTER}${Y}\\.${M}\\.${D}(?!\\.?[\\d０-９])`, "gu")],
  ["slash-year-last", new RegExp(`${NOT_AFTER}${M}[/／]${D}[/／]${Y}${NOT_BEFORE}`, "gu")],
  ["nen-gappi", new RegExp(`${Y}年\\s?${M}月\\s?${D}日`, "gu")],
];

const monthShapes = (months: string): Shape[] =>
  months === ""
    ? []
    : [
        ["month-day-year", new RegExp(`\\b(?:${months})\\.?\\s+(?<d>\\d{1,2})(?:st|nd|rd|th)?,?\\s+\\d{4}\\b`, "gu")],
        ["day-month-year", new RegExp(`\\b(?<d>\\d{1,2})(?:st|nd|rd|th)?\\s+(?:${months})\\.?,?\\s+\\d{4}\\b`, "gu")],
      ];

const eraShapes = (eras: string): Shape[] => (eras === "" ? [] : [["era", new RegExp(`(?:${eras})\\s?(?:${DIGIT}{1,2}|元)年\\s?${M}月\\s?${D}日`, "gu")]]);

/** 語彙表の語を使う形。月の名前は書いたとおりに照らす（小文字の may は月ではない）。 */
const namedShapes = (words: DateWords): Shape[] => [...monthShapes(words.months.map(escaped).join("|")), ...eraShapes(words.eras.map(escaped).join("|"))];

const FULLWIDTH_OFFSET = 0xfee0;
const halfWidth = (text: string): string => text.replace(/[０-９]/gu, (char) => String.fromCharCode(char.charCodeAt(0) - FULLWIDTH_OFFSET));

const MONTHS_IN_YEAR = 12;
const PERCENT = 100;
const DAYS_IN_MONTH = 31;

type Groups = Readonly<Record<string, string | undefined>> | undefined;

const numberIn = (groups: Groups, name: string): number => Number(halfWidth(groups?.[name] ?? ""));

const isMonthDay = (month: number, day: number): boolean => month >= 1 && month <= MONTHS_IN_YEAR && day >= 1 && day <= DAYS_IN_MONTH;

/** 数字の組が月と日として読めるか。読めなければ版や番号（2026.10.45）。 */
const isCalendar = (groups: Groups): boolean => isMonthDay(numberIn(groups, "m"), numberIn(groups, "d"));

/** 月の名前で書いた日付の日。月は名前で決まる。 */
const isDay = (groups: Groups): boolean => isMonthDay(1, numberIn(groups, "d"));

/** 年が後ろの数字の組（10/2/2026、25/12/2026）。月日の順は国で違うので、どちらの順でも読めればよい。 */
const isEitherOrder = (groups: Groups): boolean =>
  isMonthDay(numberIn(groups, "m"), numberIn(groups, "d")) || isMonthDay(numberIn(groups, "d"), numberIn(groups, "m"));

/** 書き方ごとの、数が月と日として読めるかの確かめ。 */
const CHECKS: Readonly<Record<string, (groups: Groups) => boolean>> = {
  iso: isCalendar,
  "year-slash": isCalendar,
  "year-dot": isCalendar,
  "nen-gappi": isCalendar,
  "slash-year-last": isEitherOrder,
  era: isCalendar,
  "month-day-year": isDay,
  "day-month-year": isDay,
};

const found = (style: string, pattern: RegExp, text: string): WrittenDate[] => {
  const check = CHECKS[style];
  return [...text.matchAll(pattern)].flatMap((match) => (check?.(match.groups) === true ? [{ offset: match.index, written: match[0], style }] : []));
};

/** 文字列の中の日付と、その書き方。形どうしは同じ所に当たらない（区切りの字と、前後に来ない字が違う）。 */
export const datesIn = (text: string, words: DateWords): WrittenDate[] =>
  [
    ...numericShapes().flatMap(([style, pattern]) => found(style, pattern, text)),
    ...namedShapes(words).flatMap(([style, pattern]) => found(style, pattern, text)),
  ].toSorted((left, right) => left.offset - right.offset);

/** 少ないほうの書き方の日付と、多いほうの書き方の数と例。 */
export type DateMinority = { readonly odd: readonly WrittenDate[]; readonly majority: WrittenDate; readonly count: number; readonly total: number };

/**
 * いちばん多い書き方の例と、それより少ない書き方のうち、その書き方の日付の割合が limit パーセント以下のものの日付。
 * 割合は書き方ごとに測る。一つの書き方が limit を超えれば使い分け（表は 2026-10-02、本文は 2026年10月2日）と読むが、
 * 三つ目の書き方をその数に足すと、迷い込んだ一つの日付を見逃す。いちばん多い書き方が同じ数で並べば、例は先に出たほうの日付。
 */
export const dateMinority = (dates: readonly WrittenDate[], limit: number): DateMinority | undefined => {
  const counts = new Map<string, number>();
  dates.forEach((date) => counts.set(date.style, (counts.get(date.style) ?? 0) + 1));
  const top = Math.max(0, ...counts.values());
  const countOf = (date: WrittenDate): number => counts.get(date.style) ?? 0;
  const odd = dates.filter((date) => countOf(date) < top && countOf(date) * PERCENT <= dates.length * limit);
  const majority = dates.find((date) => countOf(date) === top);
  if (majority === undefined || odd.length === 0) return undefined;
  return { odd, majority, count: top, total: dates.length };
};

/** 行の頭から日付までが、箇条書きの印・表の区切り・強調の印と空白だけ。予定表の行の頭の日付（- 2026-10-16: …、| 2026-10-16 |）。 */
const LINE_HEAD = /(?:^|\|)[\s>*_+-]*(?:\d+[.)]\s+)?$/u;

/** 日付が行の頭（箇条書きの項目や表の升の頭）にあるか。 */
export const opensLine = (text: string, offset: number): boolean => LINE_HEAD.test(text.slice(text.lastIndexOf("\n", offset - 1) + 1, offset));

/** 刻印のラベルと日付の間に来る字（更新日：、Last updated: ）。 */
const STAMP_GAP = /[\s:：]/u;
/** 末尾の、ラベルと日付の間の字を外した文字列。 */
const withoutGap = (text: string): string => {
  const chars = text.split("");
  return chars.slice(0, chars.findLastIndex((char) => !STAMP_GAP.test(char)) + 1).join("");
};

/** 刻印のラベルの前に来てよい字。行の頭か、ページの部品を区切る空白と縦線（ページID：0014616 更新日：）と、刻印を囲む開き括弧（［更新日 2021年10月1日]）。 */
const STAMP_LEAD = /[\s|｜[［【(（]/u;

/**
 * text が刻印のラベル word で終わり、ラベルが行の頭か区切りの後ろから始まる。文の中の語（この日付は公開：、The date:、
 * 1Updated）は刻印のラベルではない。語彙表に書いたとおりの字で照らす。
 */
const endsWithLabel = (text: string, word: string): boolean => {
  const start = text.length - word.length;
  if (word === "" || start < 0 || !text.endsWith(word)) return false;
  return start === 0 || STAMP_LEAD.test(text.charAt(start - 1));
};

/**
 * 日付のすぐ前が、ページの更新日・公開日の刻印のラベル（更新日：2026年10月13日、Last updated: 2 October 2026）。
 * 刻印は CMS が付ける付帯情報で、本文の日付の書き方（令和8年…）とは別の書き方をしてよい。
 */
export const stampedDate = (text: string, offset: number, stampLabels: readonly string[]): boolean => {
  const before = withoutGap(text.slice(text.lastIndexOf("\n", offset - 1) + 1, offset));
  return stampLabels.some((label) => endsWithLabel(before, label));
};

/** 見出しの行。 */
const HEADING_LINE = /^ {0,3}#{1,6}(?:\s|$)/u;
/** 日付を除いた行に残ってよいもの: 空白と強調の印。 */
const DATE_ONLY_REST = /^[\s*_]*$/u;

const lineAround = (text: string, offset: number): Span => {
  const end = text.indexOf("\n", offset);
  return { start: text.lastIndexOf("\n", offset - 1) + 1, end: end === -1 ? text.length : end };
};

/**
 * 文書の頭（空行と見出しのほかに何も無い所）の、日付だけの行。題のすぐ下に CMS が付けるページの日付（# 講師募集 / 2026年10月7日）で、
 * 書いた人が本文で選んだ書き方（令和8年…）とは別のもの。source は記法を覆う前の文書で、位置は text と同じ。
 */
export const headerDate = (source: string, date: WrittenDate): boolean => {
  const line = lineAround(source, date.offset);
  const rest = source.slice(line.start, date.offset) + source.slice(date.offset + date.written.length, line.end);
  if (!DATE_ONLY_REST.test(rest)) return false;
  return source
    .slice(0, line.start)
    .split("\n")
    .every((above) => above.trim() === "" || HEADING_LINE.test(above));
};

/** 括弧一つで行の全部を囲んだ行（［受理：2020-11-18］、［更新日 2021年10月1日]）。 */
const BRACKETED_LINE = /^\s*[[［【(（][^\]］】)）\n]*[\]］】)）]\s*$/u;

/** 日付が、括弧一つで囲んだ行の中にある。論文の受理日や頁の更新日を付け足した刻印で、本文の日付の書き方とは別のもの。 */
export const bracketedDate = (text: string, date: WrittenDate): boolean => {
  const line = lineAround(text, date.offset);
  return BRACKETED_LINE.test(text.slice(line.start, line.end));
};

/**
 * 日付の置き場所の手がかり。stampLabels は刻印のラベル（語彙表 date-stamp-label）、cited は文献一覧と注の並びの範囲、
 * source は記法を覆う前の文書（文書の頭の日付の行を見分ける）、headings は見出しの頭の位置。
 */
export type DatePlaces = {
  readonly stampLabels?: readonly string[];
  readonly cited?: readonly Span[];
  readonly source?: string;
  readonly headings?: readonly number[];
};

type DateGroup = "head" | "body" | "stamp" | "cited" | "listed" | "timed";

const isWithin = (spans: readonly Span[], offset: number): boolean => spans.some((span) => offset >= span.start && offset < span.end);

/** 箇条書きの項目の行。 */
const LIST_ITEM_LINE = /^\s*(?:[-*+]|\d+[.)])\s/u;
const OPENS_ASIDE = /[(（]$/u;
/** 括弧を閉じて行が終わる。後ろに続く括弧書き（（PDF））も項目の印。 */
const CLOSES_LINE = /^[)）](?:\s*[(（][^)）\n]*[)）])*\s*$/u;

/** 箇条書きの項目の終わりの括弧の日付（- 研究集会（2025/11/20））。text は項目の印が残っている文書。催しや記事の一覧が項目ごとに付ける日付で、本文の書き方とは別のもの。 */
const listedDate = (text: string, date: WrittenDate): boolean => {
  const line = lineAround(text, date.offset);
  return (
    LIST_ITEM_LINE.test(text.slice(line.start, line.end)) &&
    OPENS_ASIDE.test(text.slice(line.start, date.offset)) &&
    CLOSES_LINE.test(text.slice(date.offset + date.written.length, line.end))
  );
};

/** 同じ形でこの回数以上出る行は、ページごとに繰り返す行。二度なら、同じ文を二か所に書いただけのことがある。 */
const REPEATED_LINE_MIN = 3;

/** 同じ形（前後の空白を除く）で REPEATED_LINE_MIN 回以上出る、空でない行。 */
const repeatedLines = (text: string): ReadonlySet<string> => {
  const counts = new Map<string, number>();
  text.split("\n").forEach((line) => {
    const key = line.trim();
    if (key !== "") counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  return new Set([...counts].filter(([, count]) => count >= REPEATED_LINE_MIN).map(([key]) => key));
};

/**
 * 日付が、ページごとに同じ形で繰り返す行にある。綴じた写しの各ページに付く出所の刻印（届け出の名前と日付）で、本文の日付の書き方とは別のもの。
 * 数えれば本文の日付より多くなり、本文の書き方を少ないほうと読ませてしまう。
 */
const repeatedDate = (text: string, date: WrittenDate, repeated: ReadonlySet<string>): boolean => {
  const line = lineAround(text, date.offset);
  return repeated.has(text.slice(line.start, line.end).trim());
};

/** 日付のすぐ後ろの時刻（2:22:22 PM、, 15:04、10:00）。同じ行の中だけを見る。 */
const CLOCK_AFTER = /^,?[ \t]+\d{1,2}:\d{2}(?!\d)/u;
/** 時刻を探す、日付の後ろの字数。 */
const CLOCK_REACH = 16;

/**
 * 時刻の付いた日付（タイムスタンプ）。例の値や記録として同じ書き方で並べる日時は、本文の暦の日付と別の決まりで書く。
 * 時刻の前に置いた日付（00:00, 15 October 1582）は暦の日付のまま。
 */
const timedDate = (text: string, date: WrittenDate): boolean => {
  const end = date.offset + date.written.length;
  return CLOCK_AFTER.test(text.slice(end, end + CLOCK_REACH));
};

const groupOf = (text: string, date: WrittenDate, places: DatePlaces, repeated: ReadonlySet<string>): DateGroup => {
  if (isWithin(places.cited ?? [], date.offset)) return "cited";
  if (stampedDate(text, date.offset, places.stampLabels ?? []) || bracketedDate(text, date) || repeatedDate(text, date, repeated)) return "stamp";
  if (places.source !== undefined && headerDate(places.source, date)) return "stamp";
  if (opensLine(text, date.offset)) return "head";
  if (timedDate(text, date)) return "timed";
  return listedDate(places.source ?? text, date) ? "listed" : "body";
};

/** 節（見出しから次の見出しまで）の頭。見出しの前は -1。 */
const sectionOf = (headings: readonly number[], offset: number): number => headings.filter((start) => start <= offset).at(-1) ?? -1;

/** 行の頭の日付を節ごとに分ける。予定表の節と更新の記録の節は、それぞれの中でそろえる。 */
const bySection = (dates: readonly WrittenDate[], headings: readonly number[]): WrittenDate[][] => {
  const keys = [...new Set(dates.map((date) => sectionOf(headings, date.offset)))];
  return keys.map((key) => dates.filter((date) => sectionOf(headings, date.offset) === key));
};

/** タイムスタンプが自分の書き方を持つと読むのに要る、同じ書き方の数。一つだけの日時は、本文の書き方で書くはずのもの。 */
const TIMED_CONVENTION_MIN = 2;

/** 同じ書き方で TIMED_CONVENTION_MIN 個以上あるタイムスタンプは別の組。そうでなければ本文の日付と比べる。 */
const withTimed = (body: readonly WrittenDate[], timed: readonly WrittenDate[]): WrittenDate[][] => {
  const commonest = Math.max(0, ...timed.map((date) => timed.filter((other) => other.style === date.style).length));
  return commonest >= TIMED_CONVENTION_MIN ? [[...body], [...timed]] : [[...body, ...timed].toSorted((left, right) => left.offset - right.offset)];
};

/**
 * 行の頭の日付と、文の中の日付と、更新日・公開日の刻印（ページごとに繰り返す行も）の日付と、項目の終わりの括弧の日付を分ける。予定表を 2026-10-16 で並べ、
 * 文では 14 October 2026 と書くのは使い分けで、混ざりではない。行の頭の日付は、節ごとに分ける（予定表の節と
 * 更新の記録の節）。刻印のラベルは言語パッケージの語彙表（date-stamp-label）が渡す。書き方はそれぞれの組の中でだけ比べる。
 * 時刻の付いた日付は、同じ書き方で並べていれば本文と別に比べる。文献一覧と注の並びの中の日付は、どの組にも入れない。
 */
export const dateGroups = (text: string, dates: readonly WrittenDate[], places: DatePlaces = {}): WrittenDate[][] => {
  const repeated = repeatedLines(text);
  const inGroup = (group: DateGroup): WrittenDate[] => dates.filter((date) => groupOf(text, date, places, repeated) === group);
  return [...bySection(inGroup("head"), places.headings ?? []), ...withTimed(inGroup("body"), inGroup("timed")), inGroup("stamp"), inGroup("listed")].filter(
    (group) => group.length > 0,
  );
};
