import type { Detector, Finding, Span } from "../plugin.ts";
import { latinCompanyFormRegExp, latinCompanyFormSpans } from "../latin-company-form.ts";
import { firstEndingAfter } from "../soft-break.ts";
import { quoteAround } from "./quote-around.ts";

/**
 * 句読点が二つ並んだところ（「。。」「、。」「,,」「..」）。打ち直しで残った印。
 * 同じ印を三つ以上並べたもの（「...」「。。。」）は、わざと伸ばした書き方なので数えない。その後ろに一つだけ付けた印（「...。」）も数えない。
 * コロンは「::」（C++ の名前、IPv6）があるので見ない。
 */
const PUNCTUATION_RUN = /[、。，．,.;；]{2,}/gu;

/** 略語の点の後ろの読点やセミコロン（e.g.,、Inc.,、etc.;）。 */
const AFTER_ABBREVIATION = /^\.[,;]$/u;

const WORD = /[\p{L}\p{N}]/u;

/** 点を内に持つ節の番号（5.1、12.3）。その後ろの「.,」は略語の点ではなく、番号に付けた余分な点。 */
const SECTION_NUMBER_BEFORE = /(?:^|[^\p{L}\p{N}.])\d+(?:\.\d+)+$/u;

/** 番号を探す、印の前の字数。 */
const NUMBER_REACH = 20;

const isAfterAbbreviation = (text: string, { start, run }: DoubledMarks): boolean =>
  AFTER_ABBREVIATION.test(run) && !SECTION_NUMBER_BEFORE.test(text.slice(Math.max(0, start - NUMBER_REACH), start));

/** 「..」の前後が字か数字か「/」なら、範囲や道のり（1..10、a..b、../）で、書き損じではない。 */
const JOINED = /[\p{L}\p{N}/]/u;

const isDrawnOut = (run: string): boolean => run.length >= 3 && [...run].every((mark) => mark === run.charAt(0));

/** 伸ばした印（「...」「、、、」）は三点リーダーの代わりで、すぐ後ろの一つの印（「...。」「、、、。」）は文を閉じる印。 */
const isDrawnOutThenClosed = (run: string): boolean => isDrawnOut(run.slice(0, -1));

const CLAUSE_MARK = /^[,;]$/u;

/** 読点やセミコロンのすぐ後ろの伸ばした点（「section 4,...」「Part I;...」）は、削られた語の跡を示す省略の印（英国の法令の本文）。 */
const isClauseMarkThenEllipsis = (run: string): boolean => CLAUSE_MARK.test(run.charAt(0)) && run.charAt(1) === "." && isDrawnOut(run.slice(1));

const isJoinedDots = (text: string, start: number, run: string): boolean =>
  run === ".." && (JOINED.test(text.charAt(start + run.length)) || text.charAt(start - 1) === "/");

export type DoubledMarks = { readonly start: number; readonly run: string };

/** 並びの終わりの点が次の語の頭（「、.NET」「。.well-known」）なら、その点は語のうち。 */
const withoutWordDot = (text: string, found: DoubledMarks): DoubledMarks =>
  found.run.endsWith(".") && !isDrawnOut(found.run) && found.run !== ".." && WORD.test(text.charAt(found.start + found.run.length))
    ? { start: found.start, run: found.run.slice(0, -1) }
    : found;

/** 目次の行の終わりの点線（リーダー）と、その後ろのページ番号（「Command..     7」「Forces,.....  6」「序文.... iv」）。 */
const LEADER_THEN_PAGE = /^[ \t]*(?<page>[\divx]+)[ \t]*(?:\r?\n|$)/u;
const PAGE_DIGITS = /^\d{1,4}$/u;
/** 前付けのページ番号のローマ数字（i から xxxix）。 */
const PAGE_ROMAN = /^x{0,3}(?:ix|iv|v?i{0,3})$/u;

const isPageNumber = (page: string): boolean => PAGE_DIGITS.test(page) || (page !== "" && PAGE_ROMAN.test(page));

/** 点線の後ろの、揃えのための二つ以上の空白と次の欄（配役表の「NORA..  Emma Vernon」）。 */
const LEADER_THEN_GAP = /^[ \t]{2,}\S/u;
/** 同じ段落の、ほかの長い点線と揃えの空白（「MAURYA......  Honor Lavelle」）。 */
const LONG_LEADER_THEN_GAP = /\.{3}[ \t]{2,}\S/u;

const paragraphAround = (text: string, offset: number): string => {
  const before = text.lastIndexOf("\n\n", offset);
  const after = text.indexOf("\n\n", offset);
  return text.slice(before === -1 ? 0 : before + 2, after === -1 ? text.length : after);
};

/** 点線の後ろが揃えの空白で、同じ段落にほかの長い点線も揃えの空白に続く（点線で欄を揃えた表）。 */
const isLeaderColumn = (text: string, leaderEnd: number): boolean =>
  LEADER_THEN_GAP.test(text.slice(leaderEnd)) && LONG_LEADER_THEN_GAP.test(paragraphAround(text, leaderEnd));

const isLeaderBefore = (text: string, leaderEnd: number): boolean =>
  isPageNumber(LEADER_THEN_PAGE.exec(text.slice(leaderEnd))?.groups?.["page"] ?? "") || isLeaderColumn(text, leaderEnd);

/** 並びの終わりの点がページ番号の前の点線か、点線で欄を揃えた表の点線なら、その点は点線で、並びの印ではない。 */
const withoutLeader = (text: string, found: DoubledMarks): DoubledMarks => {
  const kept = found.run.slice(0, Array.from(found.run).findLastIndex((mark) => mark !== ".") + 1);
  return kept !== found.run && isLeaderBefore(text, found.start + found.run.length) ? { start: found.start, run: kept } : found;
};

/**
 * 並びのうち、英字の会社の形（CO.，LTD.、INC.）の中の印の数。形の点や「，」は名前の一部で、並びの印ではない。
 * names は昇順で重ならない（正規表現の順の一致）。並びに掛かりうるのは、並びの終わる前に始まる高々 run.length 個の形。
 */
const marksInNames = ({ start, run }: DoubledMarks, names: readonly Span[]): number => {
  const first = firstEndingAfter(names, start);
  const near = names.slice(first, first + run.length);
  return [...run].filter((_, at) => near.some((name) => start + at >= name.start && start + at < name.end)).length;
};

/** 半角の点と空白: 書誌の要素の区切り（「佐藤翔. 」「LRG. 」「p. 136」）。 */
const ELEMENT_SEPARATOR = /\. /gu;
/** 書誌の行には、この数より多くの区切りの点がほかにもある（著者の後ろ、誌名の後ろ、ページの前）。 */
const MIN_OTHER_SEPARATORS = 2;
/** 和文の終わりの印（。？！）のすぐ後ろの区切りの点（「考えてみた。. LRG.」）。 */
const STOP_THEN_SEPARATOR = /^[。？！]\.$/u;

const lineAround = (text: string, offset: number): { readonly start: number; readonly text: string } => {
  const start = text.lastIndexOf("\n", offset - 1) + 1;
  const end = text.indexOf("\n", offset);
  return { start, text: text.slice(start, end === -1 ? text.length : end) };
};

/**
 * 「。」で終わる書名の後ろの、書誌の要素の区切りの点（佐藤翔. なぜ生まれたのか？その原因を考えてみた。. LRG. 2019, p. 1-9.）。
 * 点の後ろが空白で、同じ行にほかの区切りの点が二つ以上あるときだけ（書誌の行）。
 */
const isCitationSeparator = (text: string, { start, run }: DoubledMarks): boolean => {
  if (!STOP_THEN_SEPARATOR.test(run) || text.charAt(start + run.length) !== " ") return false;
  const line = lineAround(text, start);
  const dot = start + run.length - 1 - line.start;
  return [...line.text.matchAll(ELEMENT_SEPARATOR)].filter((match) => match.index !== dot).length >= MIN_OTHER_SEPARATORS;
};

const isSlip = (text: string, found: DoubledMarks, names: readonly Span[]): boolean => {
  const { start, run } = found;
  return (
    run.length - marksInNames(found, names) >= 2 &&
    !isDrawnOut(run) &&
    !isDrawnOutThenClosed(run) &&
    !isClauseMarkThenEllipsis(run) &&
    !isAfterAbbreviation(text, found) &&
    !isJoinedDots(text, start, run) &&
    !isCitationSeparator(text, found)
  );
};

/** text の中の、句読点が重なった並び（位置と並び）。names は数えない名前（英字の会社の形）の範囲。 */
export const doubledMarks = (text: string, names: readonly Span[] = []): DoubledMarks[] =>
  [...text.matchAll(PUNCTUATION_RUN)]
    .map((match) => withoutLeader(text, withoutWordDot(text, { start: match.index, run: match[0] })))
    .filter((found) => isSlip(text, found, names));

export const doubledPunctuation: Detector = (doc): Finding[] => {
  const text = doc.prose ?? doc.source;
  const forms = latinCompanyFormRegExp((doc.lexicons["company-form-latin"] ?? []).map((entry) => entry.pattern));
  return doubledMarks(text, latinCompanyFormSpans(text, forms)).map(({ start, run }) => ({
    rule: "",
    severity: "warning",
    line: 0,
    column: 0,
    quote: quoteAround(text, start, start + run.length),
    values: { marks: run, offset: start },
  }));
};
