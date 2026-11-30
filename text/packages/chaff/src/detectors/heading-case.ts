import { straightApostrophes } from "../orthography.ts";
import { withoutCodeWords } from "./heading-code-words.ts";

/** 語の中のアポストロフィは ' に畳んでから読む（Fed’s）。’ を語の外に置くと、’s が小文字の語に見える。 */
const WORD = /[A-Za-z][A-Za-z'-]*/gu;

/** 小さい語は Title Case でも小文字のままなので、大文字化の判定から外す。 */
export const MINOR_WORDS: ReadonlySet<string> = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "of",
  "in",
  "on",
  "at",
  "to",
  "for",
  "with",
  "as",
  "by",
  "from",
  "is",
  // 語の並び（WORD）は点を含まないので、vs. と v. は vs と v で拾う。
  "vs",
  "v",
  "via",
]);

/**
 * AP・APA の Title Case は短い接続詞 if・nor を小文字で書き、Chicago・MLA は大文字で書くことがある（What To Do if You…）。
 * どちらの書き方も Title Case なので、どちらの流儀の証拠にもしない。
 */
const SHORT_CONJUNCTIONS: ReadonlySet<string> = new Set(["if", "nor"]);

/** 大文字だけの語（PR・FCPs）は略語で、どちらの流儀でも大文字のまま。Title Case の証拠にならない。 */
const ACRONYM = /^[A-Z]{2,}s?$/u;

const TITLE_DEPTH = 1;

const CAPITAL_START = /^[A-Z]/u;

/**
 * 見出しの頭の番号の札（Section 3. / Day 1: / Part II:）。札の語は流儀によらず大文字で始まり、続く題の語数にも数えない。
 * 番号は 3 桁までで、後ろに「.」「:」「)」か ダッシュ、または括弧に入れた題（Rule 1 (Labels)）があるものだけ（Windows 11 Setup も Budget 2026: も札ではない）。
 */
const LABEL_HEAD = /^\s*\p{Lu}\p{Ll}+\s+(?:\d{1,3}(?:\.\d{1,3})*|[IVXLC]+)/u;
/** What closes the label: a mark and a space, or a space before a bracketed title. */
const LABEL_END = /^(?:\s*[.:)\-\u2013\u2014]\s+|\s+(?=\())/u;

export const withoutLeadingLabel = (heading: string): string => {
  const head = LABEL_HEAD.exec(heading)?.[0];
  const end = head === undefined ? undefined : LABEL_END.exec(heading.slice(head.length))?.[0];
  return head === undefined || end === undefined ? heading : heading.slice(head.length + end.length);
};

/**
 * 見出しの頭の字や小さいローマ数字の札（a. / b) / iv. / (c)）。札は流儀によらず小文字か大文字のまま書くので、語に数えない。
 * 字の後ろに「.」か「)」があるものだけ（A Guide も I Think も札ではない）。
 */
const LETTER_LABEL = /^\s*\(?(?:[A-Za-z]|[ivxlc]{2,6}|[IVXLC]{2,6})[.)]\s+/u;

/**
 * 3 桁までの番号が続く大文字の語（Urbos 100・Windows 11）は型式や版の名前で、どちらの流儀でも大文字で書く。
 * 4 桁の年が続く語（Timeline 1901-1950・Report 2025）は名前とは限らないので、証拠に残す。
 */
const NUMBER_AFTER = /^\s+\d{1,3}(?!\d)/u;

/** 空白を挟んだ / は名前を並べる（Login / Sign Up）。並べた名前はそれぞれ見出しの頭と同じく大文字で始まる。 */
const ALTERNATIVES = /(?<=\s)\/(?=\s)/u;

type HeadingWord = { readonly word: string; readonly numbered: boolean };

const wordsOf = (segment: string): HeadingWord[] => {
  const text = withoutCodeWords(segment);
  return [...text.matchAll(WORD)].map((match) => ({
    word: match[0],
    numbered: CAPITAL_START.test(match[0]) && NUMBER_AFTER.test(text.slice(match.index + match[0].length)),
  }));
};

/** 大文字で始まる最初の語は、どちらの流儀でもそう書くので数えない。 */
const withoutCapitalFirst = (words: readonly HeadingWord[]): readonly HeadingWord[] => (CAPITAL_START.test(words[0]?.word ?? "") ? words.slice(1) : words);

/**
 * 見出しが Title Case か。判定できなければ undefined。fixedCase は流儀によらず大文字で書く語（曜日・月の名）で、
 * どちらの流儀の証拠にもならないので数えない。
 */
export const isTitleCase = (heading: string, fixedCase: ReadonlySet<string> = new Set()): boolean | undefined => {
  const segments = straightApostrophes(withoutLeadingLabel(heading).replace(LETTER_LABEL, "")).split(ALTERNATIVES).map(wordsOf);
  // 大文字で始まる最初の語を数えないので、後ろの 1 語で決まる（Incident Review Completion の Completion）。
  // 小文字で始まる最初の語（impl、iOS）は名前やコードで、それを含めて 2 語ないと決めない。
  const capitalStart = CAPITAL_START.test(segments[0]?.[0]?.word ?? "");
  const words = segments
    .flatMap(withoutCapitalFirst)
    .filter(({ numbered }) => !numbered)
    .map(({ word }) => word)
    .filter((word) => !MINOR_WORDS.has(word.toLowerCase()) && !SHORT_CONJUNCTIONS.has(word.toLowerCase()) && !ACRONYM.test(word) && !fixedCase.has(word));
  if (words.length < (capitalStart ? 1 : 2)) return undefined;
  const capitalized = words.filter((word) => word[0] === word[0]?.toUpperCase()).length;
  return capitalized === words.length;
};

/**
 * 文書の題名。最初の見出しが深さ 1 で、深さ 1 の見出しがほかに無いときの、その見出し。
 * 深さ 1 が複数あると、最初のものが題名なのか章なのかを構造からは決められないので、題名とは呼ばない。
 * 見出しより前の導入部（深さ 0）は見出しではないので数えない。
 */
export const pageTitleOf = <T extends { readonly depth: number }>(sections: readonly T[]): T | undefined => {
  const title = enclosingHeadingOf(sections);
  return title?.depth === TITLE_DEPTH ? title : undefined;
};

/**
 * The first heading, when no other heading is as shallow: it encloses every other heading, so it names the document even
 * below depth 1 ("### §1030. Fraud…" over the notes' "#### Amendments") and after a preamble that is not a heading.
 */
export const enclosingHeadingOf = <T extends { readonly depth: number }>(sections: readonly T[]): T | undefined => {
  const headed = sections.filter((section) => section.depth > 0);
  const first = headed[0];
  if (first === undefined || headed.some((section) => section !== first && section.depth <= first.depth)) return undefined;
  return first;
};

/**
 * Depth-1 headings, when there is more than one: each may title a separate piece (a roundup of posts) or be a chapter, and
 * the structure cannot tell which. A title is a name, so these still count as the document's style but are never reported.
 */
export const separateTitlesOf = <T extends { readonly depth: number }>(sections: readonly T[]): readonly T[] => {
  const titles = sections.filter((section) => section.depth === TITLE_DEPTH);
  return titles.length > 1 ? titles : [];
};

export type CaseCounts = { readonly titleCase: number; readonly sentenceCase: number };

/**
 * 節の見出しのうち少数派の流儀（true なら Title Case）。少数派が無ければ undefined。
 * 題名は数に入れない。題名は名前なので、節と流儀を分けるのはよくある揃えかた。
 * 同数のときだけ題名の流儀で決める。題名と同じ流儀のほうが、書き手の選んだ流儀である見込みが高い。
 */
export const minorityCase = (sections: CaseCounts, pageTitleCase: boolean | undefined): boolean | undefined => {
  if (sections.titleCase === sections.sentenceCase) return sections.titleCase === 0 || pageTitleCase === undefined ? undefined : !pageTitleCase;
  const minorityIsTitle = sections.titleCase < sections.sentenceCase;
  const few = minorityIsTitle ? sections.titleCase : sections.sentenceCase;
  return few === 0 ? undefined : minorityIsTitle;
};
