import type { Span, StructureNode } from "../plugin.ts";
import { escapeRegExp } from "../orthography.ts";
import { inDocumentOrder } from "./issues.ts";
import { isTitleWords } from "./contents-lines.ts";
import { verbFormsOf } from "./gerund-phrase.ts";
import { pointsAhead, type ForwardReference } from "./forward-reference.ts";
import { citesSourceBefore, sourcedInBracket, type SourceReading } from "./term-source.ts";
import {
  bracketedAfterName,
  definingNameOf,
  echoesName,
  endsLatinName,
  followsSelfPrefix,
  glossedWithName,
  MIN_ECHO,
  nameBefore,
  namesItself,
  sharedTail,
  type DefiningName,
} from "./defining-names.ts";

// 定義した語が本文で使われているか、定義より前に使われていないか。どちらも木の定義と、本文の文の字面だけで決まる。

/** bare は、定義の語（means・以下…という・the）の無い括弧の引用（("Seller")）。例を引く括弧と同じ形。 */
export type DefinedTerm = { readonly term: string; readonly span: Span; readonly line: number; readonly inline: boolean; readonly bare?: boolean };

/** 文書の位置 [start, end) の語が、使ったのではなく引用符で例として挙げただけか。 */
export type Mentioned = (start: number, end: number) => boolean;

const NEVER_MENTIONED: Mentioned = () => false;

/** 本文の一続き（文）。start は文書の中の位置。 */
export type BodyText = { readonly start: number; readonly text: string };

export type TermUse = { readonly term: DefinedTerm; readonly offset: number };

/** 強調の印（"**Agreement**"）は語の一部ではない。 */
const EMPHASIS_MARKS = /[*_]+/gu;
/** 語の長さの上限。これより長い引用（表の見出し、文）は、定義した語ではない。 */
const MAX_TERM_WORDS = 6;
/** 文の区切りや問いを含むもの（"What do you think about...?"）は、引いた言葉で、定義した語ではない。 */
const NOT_A_TERM = /(?:[?!,;:…。、？！]|\.$)/u;
const HAS_LETTER = /\p{L}/u;

const isTerm = (term: string): boolean => HAS_LETTER.test(term) && !NOT_A_TERM.test(term) && term.split(/\s+/u).length <= MAX_TERM_WORDS;

/** 木の定義を文書の順に。語でないものは外す。inline は文の途中で括弧に入れた定義（(the "Seller")、以下「甲」という）。 */
export const definedTerms = (tree: StructureNode): DefinedTerm[] =>
  inDocumentOrder(tree).flatMap((node) => {
    const term =
      node.kind === "definition"
        ? String(node.attrs["term"] ?? "")
            .replaceAll(EMPHASIS_MARKS, "")
            .trim()
        : "";
    const bare = node.attrs["form"] === "bare" ? { bare: true } : {};
    return isTerm(term) ? [{ term, span: node.span, line: node.line, inline: node.attrs["placement"] === "inline", ...bare }] : [];
  });

const LATIN_EDGE = /^[\p{Script=Latin}\p{N}]|[\p{Script=Latin}\p{N}]$/u;
/** 一字の漢字の語（「法」「甲」）は、漢字の後ろに続く所（方法、法律の前の「方」）では別の語の一部。 */
const SINGLE_KANJI = /^\p{Script=Han}$/u;

/** loose は最初の一字の大小を問わない（文頭の "Personal data"）。exact は書いたとおりだけ（"Access" は "early access" に当たらない）。 */
type CaseMatch = "loose" | "exact";

/** 語の間の空白は、続いた空白や改行でもよい（Normal Business\nHours、桁を揃えた写しの Normal Business      Hours）。 */
const spacedLoosely = (escaped: string): string => escaped.replace(/ +/gu, String.raw`\s+`);

/**
 * 語の現れを探す形。英字で始まる・終わる語は語の途中に当たらない（"Term" は "Terms" には当たり、"Termination" には当たらない）。
 * 複数形と所有の形（Services、Policies、Seller's）は同じ語の使用。
 */
const termPattern = (term: string, caseMatch: CaseMatch): RegExp => {
  const first = term.charAt(0);
  const rest = spacedLoosely(/\p{Ll}y$/u.test(term) ? `${escapeRegExp(term.slice(1, -1))}(?:y|ie)` : escapeRegExp(term.slice(1)));
  const caseless = caseMatch === "exact" || first.toUpperCase() === first.toLowerCase();
  const head = caseless ? escapeRegExp(first) : `[${escapeRegExp(first.toUpperCase())}${escapeRegExp(first.toLowerCase())}]`;
  if (SINGLE_KANJI.test(term)) return new RegExp(String.raw`(?<!\p{Script=Han})${head}`, "gu");
  if (!LATIN_EDGE.test(term)) return new RegExp(`${head}${rest}`, "gu");
  return new RegExp(String.raw`(?<![\p{Script=Latin}\p{N}])${head}${rest}(?:e?s|['’]s?)?(?![\p{Script=Latin}\p{N}])`, "gu");
};

const inside = (offset: number, spans: readonly Span[]): boolean => spans.some((span) => span.start <= offset && offset < span.end);

/**
 * 語の現れ（文書の中の位置）を順に。定義そのもの（"Seller" means、(the "Seller")）の中の現れは使用に数えない。
 * mentioned が言う現れ（引用符で例として挙げただけ）も数えない。
 */
export const usesOf = (
  term: string,
  texts: readonly BodyText[],
  definitionSpans: readonly Span[],
  caseMatch: CaseMatch = "loose",
  mentioned: Mentioned = NEVER_MENTIONED,
): number[] => {
  const pattern = termPattern(term, caseMatch);
  return texts.flatMap((body) =>
    [...body.text.matchAll(pattern)]
      .filter((match) => !mentioned(body.start + match.index, body.start + match.index + match[0].length))
      .map((match) => body.start + match.index)
      .filter((offset) => !inside(offset, definitionSpans)),
  );
};

type TermGroup = { readonly first: DefinedTerm; readonly spans: readonly Span[] };

/** 語ごとに、最初の定義と、その語のすべての定義の範囲。定義が何千あっても語の数だけ回る。 */
const groupsOf = (terms: readonly DefinedTerm[]): TermGroup[] => {
  const groups = new Map<string, { first: DefinedTerm; spans: Span[] }>();
  terms.forEach((defined) => {
    const group = groups.get(defined.term);
    if (group === undefined) groups.set(defined.term, { first: defined, spans: [defined.span] });
    else group.spans.push(defined.span);
  });
  return [...groups.values()];
};

/** 語か、動名詞で始まる句の動詞の形（Exercising your options の exercise your options）が、定義の外に一度でも現れるか。 */
const isUsed = (group: TermGroup, texts: readonly BodyText[], determiners: ReadonlySet<string>): boolean =>
  [group.first.term, ...verbFormsOf(group.first.term, determiners)].some((form) => usesOf(form, texts, group.spans).length > 0);

/**
 * 定義したのに、定義の外で一度も使っていない語。同じ語の定義が二つあれば、最初の一つだけを言う（二つ目は duplicate-definition）。
 * determiners: 動名詞の後ろに来て、それが目的語を取る動詞だと分かる語（英語の a, the, your）。
 */
export const unusedDefinitions = (
  terms: readonly DefinedTerm[],
  texts: readonly BodyText[],
  mentioned: Mentioned = NEVER_MENTIONED,
  determiners: ReadonlySet<string> = new Set(),
): DefinedTerm[] => {
  const groups = groupsOf(terms);
  const examples = quotesExamples(groups, texts, mentioned);
  return groups.filter((group) => !(examples && group.first.bare === true) && !isUsed(group, texts, determiners)).map((group) => group.first);
};

/**
 * 定義の語の無い括弧の引用（("Seller")）を、文書が一つも本文で使っていなければ、それは定義ではなく例の引用
 * （Plain verbs, not metaphors ("silently fails")）。引用符で挙げただけの現れは使用に数えない。
 */
const quotesExamples = (groups: readonly TermGroup[], texts: readonly BodyText[], mentioned: Mentioned): boolean =>
  !groups.some((group) => group.first.bare === true && usesOf(group.first.term, texts, group.spans, "loose", mentioned).length > 0);

/** offset を含む文。texts は start の昇順で、二分探索で引く。 */
const sentenceAt = (texts: readonly BodyText[], offset: number): BodyText | undefined => {
  let low = 0;
  let high = texts.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const body = texts[middle];
    if (body === undefined) return undefined;
    if (offset < body.start) high = middle - 1;
    else if (offset >= body.start + body.text.length) low = middle + 1;
    else return body;
  }
  return undefined;
};

/** 見出しの長さの上限。句点の無い長い行（箇条の項目）は見出しと読まない。 */
const RUN_IN_HEADING_MAX = 40;
const ENDS_OPEN = /[^。．.!?！？]$/u;

/**
 * 句点で終わらない短い文で、間を空けずに定義の文が続く: 本文に流し込んだ節の見出し（一行の報告書の「(1)経営成績等の概要」の
 * すぐ後ろに「…（以下「経営成績等」という。）」が続く）。見出しは本文の語を先取りして名づけるので、定義より前の使い方ではない。
 * 行を改めた項目（(2) 本件仮換地の指定等）は、定義の文と離れているので使い方に数える。
 */
const headsDefiningSentence = (body: BodyText | undefined, defining: number): boolean => {
  const text = body?.text.trim() ?? "";
  return body !== undefined && text.length <= RUN_IN_HEADING_MAX && ENDS_OPEN.test(text) && body.start + body.text.length === defining;
};

const LETTER = /\p{L}/gu;
/** 札の文が語のほかに持ってよい字の数（"The Agreement." の The）。 */
const LABEL_SLACK = 3;

/**
 * 札の終わりに添えた条の番地の注（（第7条関係）、(Section 4)）。同じ形の括弧の一組で、入れ子が無く、中身は番号を含む 20 字まで。
 * 長い括弧、番号の無い括弧（(if any)）、文の途中の括弧は、文の一部として読む。
 */
const SECTION_NOTE = /(?:（[^（）()]{0,20}）|\([^（）()]{0,20}\))[.。．]?\s*$/u;
const NUMBER = /[\p{N}〇一二三四五六七八九十]/u;

const withoutSectionNote = (text: string): string => {
  const note = SECTION_NOTE.exec(text);
  return note === null || !NUMBER.test(note[0]) ? text : text.slice(0, note.index);
};

/** 入れ子の無い丸括弧の一組（（願書）、(Section 2)）。 */
const PAREN_GROUP = /（[^（）()]*）|\([^（）()]*\)/gu;

/** 全体が一組の括弧の札（（買主の義務））は、条の見出しで、括弧の中が札の字。 */
const WHOLLY_PARENTHESISED = /^\s*(?:（([^（）()]*)）|\(([^（）()]*)\))\s*$/u;

const withoutParentheses = (text: string): string => {
  const stripped = text.replace(PAREN_GROUP, "");
  return stripped === text ? text : withoutParentheses(stripped);
};

/** 札の、括弧の外の字。 */
const labelWords = (text: string): string => {
  const wholly = WHOLLY_PARENTHESISED.exec(text);
  return withoutParentheses(wholly?.[1] ?? wholly?.[2] ?? text);
};

/**
 * 語だけの札の文（**12.2.** Taxes.、1. The Agreement.、（1）文化芸術推進基本計画（第7条関係））。条や節の頭に語を掲げただけで、
 * 使用ではない。終わりに添えた条の番地の注は札の字に数えない。語が括弧の中にしか無い札（記載例（願書））は、別の物の札で、語は使っている。
 */
const isLabel = (body: BodyText | undefined, term: string): boolean =>
  body !== undefined &&
  (withoutSectionNote(body.text.trimEnd()).replaceAll(term, "").match(LETTER) ?? []).length <= LABEL_SLACK &&
  labelWords(body.text).includes(term);

/** 番地の後ろの、条の題の始まり（Section 1.1   Closing. の Closing）。 */
const AFTER_ADDRESS = /\d\.?\s+(?=\p{Lu})/gu;
/** 文の終わりまでが、文の終わりの印を一つしか持たない（題の終わりの点）。 */
const CAPTION_TO_END = /^[^.!?。]*[.。]?$/u;

/**
 * 条の題の中か。番地の後ろに題を置いて文がその題で終わる所（Section 1.1 Closing.）か、文が題だけのもの（Section 6.06. の後ろの
 * Financing Covenant.、Company Stockholder Meeting; Company Proxy Statement.）。
 */
const insideCaption = (body: BodyText | undefined, offset: number): boolean => {
  if (body === undefined) return false;
  const at = offset - body.start;
  const starts = [...body.text.matchAll(AFTER_ADDRESS)].filter((start) => start.index + start[0].length <= at);
  const last = starts.at(-1);
  const caption = last === undefined ? body.text : body.text.slice(last.index + last[0].length);
  return CAPTION_TO_END.test(caption.trimEnd()) && isTitleWords(caption);
};

/**
 * 文書の位置が、題・見出し・条の見出しの行（と、definedAt の定義を先取りした要約の節）にあるか。見出しは節の中身に名前を付けるだけで、
 * 語を使った所ではない。
 */
export type IsTitle = (offset: number, definedAt: number) => boolean;

const NEVER_TITLE: IsTitle = () => false;

const HAN = /\p{Script=Han}/u;

/** 漢字で終わる語の後ろに漢字が続く現れは、もっと長い語の一部（監査委員会の監査委員、保険金請求権の保険金請求）。 */
const continuesInHan = (texts: readonly BodyText[], term: string, offset: number): boolean => {
  const body = sentenceAt(texts, offset);
  return body !== undefined && HAN.test(term.at(-1) ?? "") && HAN.test(body.text.charAt(offset - body.start + term.length));
};

/** 半角の長音・濁点・中黒（ｰ ﾞ ﾟ ･）は Katakana の字ではないが、片仮名の名前の一部。 */
const KATAKANA = /[\p{Script=Katakana}ーｰﾞﾟ]/u;
const NAKAGURO = /[・･]/u;

/** 語の外側の隣の字（next）とその向こうの字（beyond）が、片仮名か「・片仮名」か。 */
const katakanaJoins = (next: string, beyond: string): boolean => KATAKANA.test(next) || (NAKAGURO.test(next) && KATAKANA.test(beyond));

/**
 * 片仮名の端に片仮名が続く現れ、または「・」で片仮名とつないだ現れは、もっと長い名前の一部
 * （クリエイティブ・コモンズ・パブリック・ライセンスのパブリック・ライセンス、サブライセンスのライセンス）。
 */
const insideKatakanaName = (texts: readonly BodyText[], term: string, offset: number): boolean => {
  const body = sentenceAt(texts, offset);
  if (body === undefined) return false;
  const at = offset - body.start;
  const end = at + term.length;
  const joinedBefore = at > 0 && katakanaJoins(body.text.charAt(at - 1), at > 1 ? body.text.charAt(at - 2) : "");
  const joinedAfter = katakanaJoins(body.text.charAt(end), body.text.charAt(end + 1));
  return (KATAKANA.test(term.charAt(0)) && joinedBefore) || (KATAKANA.test(term.at(-1) ?? "") && joinedAfter);
};

/**
 * 定義の括弧の前に書いた長い名前（…ガイドライン作成の手引き（以下、「手引き」という。））を、定義より前でそのまま書いた所。
 * 名前が語で終わり、語の前の字も名前と同じなら、それは長い名前で、定義した短い名前の使用ではない。
 */
const echoesLongName = (texts: readonly BodyText[], defined: DefinedTerm, offset: number): boolean => {
  const defining = sentenceAt(texts, defined.span.start);
  const using = sentenceAt(texts, offset);
  if (defining === undefined || using === undefined) return false;
  const name = nameBefore(defining.text.slice(0, defined.span.start - defining.start));
  const written = using.text.slice(0, offset - using.start + defined.term.length);
  return name.endsWith(defined.term) && sharedTail(name, written) >= defined.term.length + MIN_ECHO;
};

/** What may follow a word inside a name up to a definition's bracket: capitalised words (Services Agreement), or kanji and katakana (本サービス利用契約). */
const NAME_RUN = /^(?:['’]?s)?(?:\s+\p{Lu}[\p{L}\p{N}&.'’-]*)*$|^[\p{Script=Han}\p{Script=Katakana}ー・･]*$/u;

/**
 * 別の語を定義する括弧の前の名前の中の現れ（This Services Agreement (this "Agreement") の Services、
 * 本サービス利用契約（以下「本契約」という。）の本サービス）。文書が自分に付けた名前で、後で定義する語の使用ではない。
 */
const insideDefiningName = (texts: readonly BodyText[], inline: readonly DefinedTerm[], defined: DefinedTerm, offset: number): boolean => {
  const body = sentenceAt(texts, offset);
  if (body === undefined) return false;
  const from = offset + defined.term.length;
  const bodyEnd = body.start + body.text.length;
  return inline.some(
    (other) =>
      other.term !== defined.term &&
      other.span.start >= from &&
      other.span.start <= bodyEnd &&
      NAME_RUN.test(nameBefore(body.text.slice(from - body.start, other.span.start - body.start))),
  );
};

const CAPITAL_OR_NON_LATIN = /\p{Lu}|[^\p{Script=Latin}\p{N}\s\p{P}]/u;

/**
 * 前で使ったと言える語。小文字の英語（("vendors")）はふつうの語としても使うので、前の現れが定義した語の使用とは限らない。
 * 一字の漢字（「法」「令」）は、ふつうの語としても書くので、当事者の呼び名（甲・乙）だけ。
 */
const isDistinctive = (term: string, singleKanjiNames: ReadonlySet<string>): boolean =>
  CAPITAL_OR_NON_LATIN.test(term) && (!SINGLE_KANJI.test(term) || singleKanjiNames.has(term));

/** 文の途中の定義ごとの、括弧の前の名前。 */
const definingNames = (terms: readonly DefinedTerm[], texts: readonly BodyText[]): Map<DefinedTerm, DefiningName> =>
  new Map(
    terms.flatMap((term): [DefinedTerm, DefiningName][] => {
      const sentence = term.inline ? sentenceAt(texts, term.span.start) : undefined;
      return sentence === undefined ? [] : [[term, definingNameOf(sentence, term.span.start, term.span.end, term.term)]];
    }),
  );

/**
 * 語を含む、もっと長い名前の中の現れか。別の語の定義の中（(the "Certificate of Merger") の Certificate）、もっと長い定義した語
 * （NFLN Agreement の NFLN）、定義の括弧の前の名前の写し（Board of Directors）、大文字の語に続く英語の名前の終わり。
 */
type InsideLongerName = (term: string, offset: number) => boolean;

/** 位置がどれかの範囲の中か。範囲を頭の順に並べ、二分探索で引く（定義が何千あっても、現れ一つに対数）。 */
const insideAnyOf = (spans: readonly Span[]): ((offset: number) => boolean) => {
  const sorted = spans.toSorted((left, right) => left.start - right.start);
  const furthestEnd: number[] = [];
  sorted.forEach((span, index) => furthestEnd.push(Math.max(furthestEnd[index - 1] ?? 0, span.end)));
  return (offset) => {
    let low = 0;
    let high = sorted.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if ((sorted[middle]?.start ?? 0) <= offset) low = middle + 1;
      else high = middle - 1;
    }
    if (high < 0 || (furthestEnd[high] ?? 0) <= offset) return false;
    return offset < (sorted[high]?.end ?? 0) || inside(offset, sorted.slice(0, high));
  };
};

const insideLongerNameIn = (texts: readonly BodyText[], terms: readonly DefinedTerm[], names: ReadonlyMap<DefinedTerm, DefiningName>): InsideLongerName => {
  const insideDefinition = insideAnyOf(terms.map((term) => term.span));
  const longNames = [...new Set([...[...names.values()].map((defining) => defining.name), ...terms.map((term) => term.term)])];
  const holding = new Map<string, readonly string[]>();
  const namesHolding = (term: string): readonly string[] => {
    const known = holding.get(term);
    if (known !== undefined) return known;
    const found = longNames.filter((name) => name !== term && name.includes(term));
    holding.set(term, found);
    return found;
  };
  return (term, offset) => {
    if (insideDefinition(offset)) return true;
    const sentence = sentenceAt(texts, offset);
    if (sentence === undefined) return false;
    const at = offset - sentence.start;
    return endsLatinName(sentence, at, term) || namesHolding(term).some((name) => echoesName(sentence, at, term, name));
  };
};

/** 英語の語が、前の大文字の語から続く長い名前の終わりにあるか（The National Security Act of 1947 の Act）。 */
const endsNameAt = (texts: readonly BodyText[], term: string, offset: number): boolean => {
  const sentence = sentenceAt(texts, offset);
  return sentence !== undefined && endsLatinName(sentence, offset - sentence.start, term);
};

/**
 * 前で書いても読み手が分かる所。文書自身の名前と定義した語（この就業規則（以下「規則」））を同じ頭を付けて書いた所（この規則は、…）と、
 * すぐ後ろの括弧に定義の長い名前を書き添えた所（こども性暴力防止法（…に関する法律））。
 */
const explainedInPlace = (
  texts: readonly BodyText[],
  term: string,
  defining: DefiningName | undefined,
  prefixes: readonly string[],
  offset: number,
): boolean => {
  const sentence = sentenceAt(texts, offset);
  if (defining === undefined || sentence === undefined) return false;
  const at = offset - sentence.start;
  return (namesItself(defining, prefixes) && followsSelfPrefix(sentence, at, prefixes)) || glossedWithName(sentence, at, term, defining.name);
};

/** offset を含む文と、その中の位置を read に渡して読む。 */
const readAt = (texts: readonly BodyText[], offset: number, read: (sentence: BodyText, at: number) => boolean): boolean => {
  const sentence = sentenceAt(texts, offset);
  return sentence !== undefined && read(sentence, offset - sentence.start);
};

/** 定義の長い名前のすぐ後ろの括弧に、語を書いた所か。 */
const definesAt = (texts: readonly BodyText[], defining: DefiningName | undefined, term: string, offset: number): boolean =>
  defining !== undefined && readAt(texts, offset, (sentence, at) => bracketedAfterName(sentence, at, term, defining.name));

/** 語の意味の出どころを書いた所（措置法69条の3所定の小規模宅地等、臨時計算書類（第九条に規定する臨時計算書類をいう。））か。 */
const citesSource = (texts: readonly BodyText[], markers: readonly string[], term: string, offset: number, read: SourceReading): boolean =>
  readAt(texts, offset, (sentence, at) => read(sentence.text, at, term, markers));

/** 語に、後ろで定義することを先に断る言葉（下記パブリック・ライセンス）が付いているか。 */
const pointsAheadAt = (texts: readonly BodyText[], words: readonly ForwardReference[], term: string, offset: number): boolean =>
  readAt(texts, offset, (sentence, at) => pointsAhead(sentence.text, at, term, words));

/**
 * 言語の語の一覧。selfPrefixes は文書自身の名前の頭（この、本、this）、sourceMarkers は語の意味の出どころを言う言葉（所定の）、
 * forwardReferences は読み手を後ろの本文へ向ける言葉（下記、below）、singleKanjiNames は前の使用を探す一字の漢字の語（当事者の呼び名の甲・乙）。
 */
export type EarlyUseWords = {
  readonly selfPrefixes?: readonly string[];
  readonly sourceMarkers?: readonly string[];
  readonly forwardReferences?: readonly ForwardReference[];
  readonly singleKanjiNames?: ReadonlySet<string>;
};

/**
 * 文の途中で括弧に入れて定義した語（(the "Seller")、以下「甲」という）を、その定義の文より前で使っている所。最初の一つだけ。
 * 定義の文の中の現れ（株式会社GovTech東京（以下「GovTech東京」という。））は、定義する名前そのものなので数えない。札の文も、
 * isTitle が言う題・見出し・目次の行も、漢字で終わる語にさらに漢字が続く長い語の一部も、定義の括弧の前の長い名前を写した所も、
 * 語を含むもっと長い名前の中も、語の前に意味の出どころを書いた所（69条の3所定の小規模宅地等）も、後ろで定義することを先に断った所（下記パブリック・ライセンス）とそれより後ろも数えない。
 * 英語の語を長い名前の終わりに書いた所（The National Security Act of 1947）より後ろの現れ（the Act）は、その名前を指すので数えない。文書自身の名前を定義した語は、selfPrefixes（この、本、this）を付けて前で書いても数えない。
 * 定義の条（"Seller" means、「甲」とは）は条の並びの頭にも終わりにも置く書き方があるので、前で使っても言わない。
 * 定義の語の無い括弧の引用（("The key point is")）は例の引用と同じ形なので、その語を引用符で挙げただけの現れ
 * （Its sentences open with "The key point is"）は使用ではない。定義の語のある定義（(the "Seller")、以下「買主」という）は、
 * 引用符に入れた現れ（The "Seller" ships）も使用。
 */
export const usesBeforeDefinition = (
  terms: readonly DefinedTerm[],
  texts: readonly BodyText[],
  mentioned: Mentioned = NEVER_MENTIONED,
  isTitle: IsTitle = NEVER_TITLE,
  { selfPrefixes = [], sourceMarkers = [], forwardReferences = [], singleKanjiNames = new Set() }: EarlyUseWords = {},
): TermUse[] => {
  const inline = terms.filter((term) => term.inline);
  const names = definingNames(terms, texts);
  const insideLongerName = insideLongerNameIn(texts, terms, names);
  return groupsOf(terms)
    .filter((group) => group.first.inline && isDistinctive(group.first.term, singleKanjiNames))
    .flatMap(({ first: defined, spans }) => {
      const defining = sentenceAt(texts, defined.span.start)?.start ?? defined.span.start;
      const uses = usesOf(defined.term, texts, spans, "exact", defined.bare === true ? mentioned : NEVER_MENTIONED).filter((offset) => offset < defining);
      const namedFirst = uses.find((offset) => endsNameAt(texts, defined.term, offset));
      const announced = uses.find(
        (offset) =>
          pointsAheadAt(texts, forwardReferences, defined.term, offset) ||
          definesAt(texts, names.get(defined), defined.term, offset) ||
          citesSource(texts, sourceMarkers, defined.term, offset, sourcedInBracket),
      );
      const first = uses.find(
        (offset) =>
          !(namedFirst !== undefined && namedFirst < offset) &&
          !(announced !== undefined && announced <= offset) &&
          !isLabel(sentenceAt(texts, offset), defined.term) &&
          !headsDefiningSentence(sentenceAt(texts, offset), defining) &&
          !insideCaption(sentenceAt(texts, offset), offset) &&
          !isTitle(offset, defined.span.start) &&
          !continuesInHan(texts, defined.term, offset) &&
          !insideKatakanaName(texts, defined.term, offset) &&
          !echoesLongName(texts, defined, offset) &&
          !insideDefiningName(texts, inline, defined, offset) &&
          !insideLongerName(defined.term, offset) &&
          !explainedInPlace(texts, defined.term, names.get(defined), selfPrefixes, offset) &&
          !citesSource(texts, sourceMarkers, defined.term, offset, citesSourceBefore),
      );
      return first === undefined ? [] : [{ term: defined, offset: first }];
    });
};
