import type { Detector, DetectorOptions, DocumentProfile, Finding, ProseDocument, Sentence, Span, Token } from "../plugin.ts";
import { compacted } from "./gram-place.ts";
import { leadingCounter, trailingOrdinals, trailingPrefix, trailingQuantity } from "./counter-edge.ts";
import { trailingAddressee, type AddresseeSuffix } from "./addressee-edge.ts";
import { trailingDecision } from "./decision-edge.ts";
import { leadingPrefix, trailingTitle, type AddresseeWords } from "./addressee-title-edge.ts";
import {
  followsForm,
  followsUnit,
  bracketNames,
  holdsQuotedName,
  inWorkTitle,
  isListItem,
  labelsLines,
  leadingDate,
  leadingOrdinal,
  leadingReference,
  trailingConjunction,
  type Edge,
} from "./kanji-name-edge.ts";
import { isNameList } from "./name-list-sentence.ts";
import { maskAddresses } from "../address-chain.ts";
import { isAddressRun } from "./place-run.ts";
import { isNamed } from "./name-run.ts";
import { closesAfterDot, isOrganisationHead, isOrganisationRun, leadingNamedOrganisation, type OrganisationWords } from "./organisation-run.ts";
import { endsInTitle, inStatuteTitle, isTitlePosition, isTitledName, repeatedRuns, titleBody, type TitleWords } from "./titled-run.ts";
import { proseText } from "../measure.ts";
import { maskSpans } from "../mask.ts";
import { quotedSpans } from "../quoted-span.ts";
import { nameSpans } from "../team-names.ts";
import { isHeadwordGenre } from "./headword-genre.ts";
import { type BreakMarks, holdsKnown, isBreakMark, isTitledPerson, repeatedTerms, standaloneNames, surfaceWithin, unknownPieces } from "./kanji-run-pieces.ts";
import { isBibliographyEntry } from "./bibliography-entry.ts";
import { isNamedByContext } from "./named-by-context.ts";

/**
 * 文字の並びを見る検出。漢字の連なりが住所か名前かだけは、形態素解析の固有名詞と数で決める。
 * 覆った箇所は空白になっているので、proseText で潰してから数える。
 */
const KANJI_RUN = /[一-鿿]+/gu;

/**
 * 漢字の連なりと、その文書全体の座標での範囲。quoted は括弧の中身がまるごとこの連なりであること。
 * placed は、題の名前の置き方（括弧を閉じる、補いの括弧が続く、文がこれだけ）をしていること。
 * after は、連なりが文の頭にあるときの、その後ろの文字（宛名の行の、空白と「殿」）。頭になければ undefined。
 * before は、文の頭から連なりの前までの文字（空白を挟んだ法人格）。
 */
type KanjiRun = {
  readonly text: string;
  readonly span: Span | undefined;
  readonly quoted: boolean;
  /** 連なりが、下に番号や内容の行が続く一行の名前（labelsLines: 児童相談所虐待対応ダイヤル / 189）。 */
  readonly label: boolean;
  readonly placed: boolean;
  readonly after: string | undefined;
  readonly before: string;
  /** 連なりの後ろから文の終わりまでの文字（中黒の後ろへ続く名前の「・適応小委員会」）。 */
  readonly next: string;
  /** 文がこの連なりだけ（用語集の見出し語の行）。 */
  readonly alone: boolean;
  /** 名前の並び（区長、副区長、…選挙管理委員会事務局長）の、「、」で区切った 1 項目がこの連なりだけ。 */
  readonly listItem: boolean;
  /** 連なりを中に含む括弧（ENCLOSING_MARKS）の中身の、文書全体の座標での範囲。 */
  readonly brackets: readonly Span[];
  /** 連なりが、引用の中の引用でない二重鉤括弧『』の中にある（『原爆犠牲国民学校教師と子どもの碑』）。 */
  readonly inWorkTitle: boolean;
};

const SPACE = /\s/gu;

/** 名前を囲む括弧。鉤括弧と、見出しや分類の名前を囲む隅付き括弧（【浪速区役所公募型比較見積】）と、欄の名前を囲む角括弧（［当事者系審判請求人］）。 */
const NAME_MARKS = { "「": "」", "『": "』", "【": "】", "［": "］" };
/** 法令の題（〜に関する法律）を囲む括弧。題の中の連なりは、題の一部。 */
const ENCLOSING_MARKS = { "「": "」", "『": "』", "（": "）", "(": ")" };

/**
 * 同じ連なりが文に二度出ても、それぞれの位置で読む。proseText は空白を詰めたり除いたりするだけなので、
 * 空白でない k 文字目は元の文でも空白でない k 文字目。番地の覆いは長さを保つので、proseText の位置がそのまま使える。
 */
/** 番地と、チームが並べた名前を空白で覆う。名前は読み手が 1 語と知っているので、前後は別の連なりになる。 */
const maskedProse = (prose: string, profile: DocumentProfile | undefined, names: readonly string[]): string =>
  maskSpans(maskAddresses(prose, profile), nameSpans(prose, names));

/**
 * 鉤括弧と隅付き括弧の中身が、この範囲（文の先頭からの位置）と、漢字も平仮名も無い語（ページ、センター）だけか（尻の丸括弧の補いは除く）。
 * 括弧でくくった名前は、書き手が 1 つの名前として示したもの（「登録業者情報検索入力ページ」）。すぐ後ろに読みの括弧を添えた連なりも同じ。
 */
const fillsQuote = (sentence: Sentence, start: number, end: number): boolean =>
  quotedSpans(sentence.text, NAME_MARKS).some((span) => holdsQuotedName(sentence.text, span, start, end)) || bracketNames(sentence.text, start, end);

const runsOf = (sentence: Sentence, profile: DocumentProfile | undefined, names: readonly string[]): KanjiRun[] => {
  const prose = proseText(sentence);
  const printed = compacted(sentence.text, "char").offsets;
  const nameList = isNameList(prose);
  return [...maskedProse(prose, profile, names).matchAll(KANJI_RUN)].map((match) => {
    const before = prose.slice(0, match.index).replace(SPACE, "").length;
    const [start, last] = [printed[before], printed[before + match[0].length - 1]];
    if (start === undefined || last === undefined)
      return {
        text: match[0],
        span: undefined,
        quoted: false,
        label: false,
        placed: false,
        after: undefined,
        before: "",
        next: "",
        alone: false,
        listItem: false,
        brackets: [],
        inWorkTitle: false,
      };
    const span = { start: sentence.span.start + start, end: sentence.span.start + last + 1 };
    const after = sentence.text.slice(0, start).trim() === "" ? sentence.text.slice(last + 1) : undefined;
    const quoted = fillsQuote(sentence, start, last + 1);
    const alone = sentence.text.slice(0, start).trim() === "" && sentence.text.slice(last + 1).trim() === "";
    const listItem = nameList && isListItem(sentence.text, start, last + 1);
    const brackets = quotedSpans(sentence.text, ENCLOSING_MARKS)
      .filter((bracket) => bracket.start <= start && last < bracket.end)
      .map((bracket) => ({ start: sentence.span.start + bracket.start, end: sentence.span.start + bracket.end }));
    return {
      text: match[0],
      span,
      quoted,
      label: labelsLines(sentence.text, start, last + 1),
      placed: isTitlePosition(sentence.text, start, last + 1),
      after,
      before: sentence.text.slice(0, start),
      next: sentence.text.slice(last + 1),
      alone,
      listItem,
      brackets,
      inWorkTitle: inWorkTitle(sentence.text, start, last + 1),
    };
  });
};

/** 連なりを数えないと決める語彙: 住所の先頭にしか来ない単位（都道府県）と、組織の名前の形と単位と、題の名前を閉じる語。 */
type NameWords = {
  readonly topUnits: ReadonlySet<string>;
  readonly organisation: OrganisationWords;
  readonly title: TitleWords;
  /** 法令・制度・給付の名前を閉じる語（施行令、制度、交付金）。置き方を問わず名前を閉じる。 */
  readonly fixedName: TitleWords;
  /** 数の後ろで日付・時刻の位置を言う単位（月）。連なりの頭にあれば、数に付いた助数詞。 */
  readonly positional: readonly string[];
  /** 宛先の名前に付く語（宛、御中）。連なりの尻にあれば、名前の後ろに付いた語。 */
  readonly addressee: readonly string[];
  /** 宛名の並びの、組織の名前の前の「各」と後ろの役職（各…学校長、…協会会長）。 */
  readonly addressees: AddresseeWords;
  /** 前に書いたものを指す語（上記、当該）。連なりの頭にあれば、後ろの語に付いた指示の語。 */
  readonly references: readonly string[];
  /** 並べた物の後ろに付く語（等）と、範囲の端や除くものを示す語（以外、以上）。連なりの尻にあれば、名前の後ろに付いた語。 */
  readonly listSuffixes: readonly string[];
  /** 連なりを閉じる、読み手が一つの語と知っている長い語（内閣総理大臣、許可事業者）。その前で連なりを割る。 */
  readonly knownWords: ReadonlySet<string>;
  /** 制度が区分に入れることを言う句（として認定）。連なりのすぐ後ろに続けば、連なりは区分の名前。 */
  readonly designations: readonly string[];
  /** お知らせやメールの題を閉じる語（お知らせ、ご案内）。 */
  readonly noticeEndings: readonly string[];
  /** 漢数字の後ろで街区を言う単位（丁目）。漢数字と合わせた番地は、連なりの中でも切れ目を見せる。 */
  readonly blockUnits: readonly string[];
  /** 会議や組織が決めたことを言う語（決定、決議）。組織の語で閉じる名前の尻にあれば、名前の後ろに付いた語。 */
  readonly decisions: readonly string[];
};

/** 1 つの文書で連なりを読むのに要るもの。titled は、文書の中で題として置かれた名前（titledNames）。 */
type RunContext = {
  readonly profile: DocumentProfile | undefined;
  readonly names: readonly string[];
  readonly words: NameWords;
  readonly titled: readonly string[];
  /** 文書の文の中に二度以上出る連なり（repeatedRuns）。題を閉じる語で終われば、書き手が名前として使い回している。 */
  readonly repeated: ReadonlySet<string>;
  /** 文書がほかで単独の連なりとして使う組織や題の名前（standaloneNames: 安全保障理事会、提供依頼申出書）と法令の名前とその名の元の語（statuteTerms）。 */
  readonly terms: ReadonlySet<string>;
  /** 文書が文の中で単独で繰り返す語（repeatedTerms: 長周期地震動階級）。連なりを閉じるときだけ、その前で割る。 */
  readonly closingTerms: ReadonlySet<string>;
  /** 文書のどこかで、括弧の中身がまるごとその連なりである名前（「署名用電子証明書確認画面」）。 */
  readonly presented: ReadonlySet<string>;
  /** 見出し語の行（文がその連なりだけ）を数えない文書か（用語集）。 */
  readonly headwords: boolean;
  /** 知っている語の語数の上限: 知っている語の字数の上限（一字一語のときの語数）。 */
  readonly maxKnownWords: number;
};

const coveringOf = (tokens: readonly Token[], span: Span): number[] =>
  tokens.flatMap((token, index) => (token.span.start < span.end && span.start < token.span.end ? [index] : []));

/**
 * 漢字の連なりが住所（東京都港区新橋二丁目）か 1 つの名前（日本銀行）か 1 つの組織の名前（国立研究開発法人産業技術総合研究所）か。
 * 形態素解析の地名・人名・組織名と数、組織の語彙で決める。
 */
const isPlaceName = (tokens: readonly Token[], span: Span, words: NameWords, formBefore: boolean): boolean => {
  const covering = coveringOf(tokens, span);
  return isAddressRun(tokens, covering, words.topUnits) || isNamed(tokens, covering) || isOrganisationRun(tokens, covering, words.organisation, formBefore);
};

/** 中黒の後ろで閉じる組織の名前の前半（独立行政法人大学改革支援・学位授与機構の「独立行政法人大学改革支援」）。 */
const isDottedName = (tokens: readonly Token[], span: Span, run: KanjiRun, organisation: OrganisationWords, formBefore: boolean): boolean =>
  closesAfterDot(run.next, organisation.units) && isOrganisationHead(tokens, coveringOf(tokens, span), organisation, formBefore);

/**
 * 題の名前か。法令・制度・給付の名前（住民基本台帳法施行令）はそれを閉じる語で終わるだけで名前。題を閉じる語
 * （大阪市鶴見区役所公募型比較見積実施要綱、自衛隊高級幹部会同）は、ここか文書のほかの所で題として置かれているか、文書が同じ連なりを繰り返している。
 */
const isTitle = (tokens: readonly Token[], span: Span, text: string, placed: boolean, context: RunContext): boolean => {
  const run = coveringOf(tokens, span).flatMap((index) => tokens.slice(index, index + 1));
  if (endsInTitle(run, context.words.fixedName)) return true;
  return endsInTitle(run, context.words.title) && (placed || isTitledName(text, context.titled) || context.repeated.has(text));
};

/** 宛名の行（各国公私立高等専門学校長、…協会会長 殿）: 連なりが行の頭にあり、後ろは空白と宛先に付く語だけ。 */
const isAddresseeLine = (run: KanjiRun, words: NameWords): boolean => {
  const after = run.after?.trim();
  return after !== undefined && (after === "" || words.addressee.includes(after));
};

/** 宛名の行か、名前の並びの 1 項目。どちらも役職を付けた名前を 1 つずつ並べたもので、尻の役職は名前の外。 */
const isNamedEntry = (run: KanjiRun, words: NameWords): boolean => run.listItem || isAddresseeLine(run, words);

/** 尻の外す語: 数に付く接頭の語か条や項の番号か宛先に付く語と、宛名の行ならその前の役職（日本博物館協会会長殿の「会長殿」）。 */
const tailOf = (tokens: readonly Token[], run: KanjiRun, span: Span, words: NameWords): AddresseeSuffix | undefined => {
  const prefix = trailingPrefix(tokens, span.end, run.text);
  const suffix =
    prefix === undefined
      ? (trailingOrdinals(tokens, span, run.text) ??
        trailingQuantity(tokens, span, run.text) ??
        trailingConjunction(tokens, span.start, span.end, run.text) ??
        trailingAddressee(tokens, span.end, run.text, words.addressee) ??
        trailingAddressee(tokens, span.end, run.text, words.listSuffixes) ??
        trailingDecision(tokens, span.end, run.text, words.decisions, words.organisation.units))
      : { surface: prefix.surface, start: prefix.span.start };
  const title = isNamedEntry(run, words) ? trailingTitle(run.text.slice(0, run.text.length - (suffix?.surface.length ?? 0)), words.addressees) : undefined;
  if (title === undefined) return suffix;
  return { surface: title + (suffix?.surface ?? ""), start: (suffix?.start ?? span.end) - title.length };
};

/** 外す語を外した残り。頭の「各」は、宛名の行でなければ、残りが名前と決まったときだけ外す（呼び出し側が戻す）。 */
type Measured = { readonly rest: Span; readonly text: string; readonly keptHead: string };

/** 頭の外す語: 数に付いた助数詞、宛名の「各」、前に書いたものを指す語（上記）か代の序数か漢数字の日付の順に、最初に当たったもの。prefix は「各」のとき。 */
const headOf = (tokens: readonly Token[], run: KanjiRun, span: Span, name: string, words: NameWords): { head?: Edge; prefix?: Token } => {
  const counter = leadingCounter(tokens, span.start, run.text, words.positional);
  if (counter !== undefined) return { head: counter };
  const prefix = leadingPrefix(tokens, span.start, name, words.addressees);
  if (prefix !== undefined) return { head: prefix, prefix };
  const reference =
    leadingReference(tokens, span.start, name, words.references) ??
    leadingOrdinal(tokens, span.start, name) ??
    leadingDate(tokens, span.start, name, run.before);
  return reference === undefined ? {} : { head: reference };
};

const measuredOf = (tokens: readonly Token[], run: KanjiRun, span: Span, words: NameWords): Measured => {
  const tail = tailOf(tokens, run, span, words);
  const name = run.text.slice(0, run.text.length - (tail?.surface.length ?? 0));
  const { head, prefix } = headOf(tokens, run, span, name, words);
  const keptHead = prefix !== undefined && !isNamedEntry(run, words) ? prefix.surface : "";
  return { rest: { start: head?.span.end ?? span.start, end: tail?.start ?? span.end }, text: name.slice(head?.surface.length ?? 0), keptHead };
};

/** 書き手が名前として示した連なり（括弧でくくった、一行に置いた、用語集の見出し語、文脈で名前と分かる）。 */
const isPresentedName = (run: KanjiRun, context: RunContext): boolean =>
  run.quoted || run.inWorkTitle || run.label || (context.headwords && run.alone) || isNamedByContext(run, context.words);

/**
 * 数えない連なりは空。頭の、数に付いた助数詞（2日日本弁護士連合会の「日」）と、尻の、数に付く接頭の語（施行令第172条の「第」）と
 * 宛先に付く語（市政情報課宛ての「宛」）は数えない。宛名の「各」と、宛名の行の役職（各国公私立高等専門学校長の「各」と「長」）も数えない。
 * 住所か名前かは、それを外した残りで決める（1日日本銀行の「日本銀行」）。品詞が無ければ判定しない。
 */
const measuredRun = (tokens: readonly Token[] | undefined, run: KanjiRun, context: RunContext): string => {
  if (isPresentedName(run, context)) return "";
  if (tokens === undefined || run.span === undefined) return run.text;
  const { rest, text, keptHead } = measuredOf(tokens, run, run.span, context.words);
  if (context.presented.has(text) || inStatuteTitle(tokens, run.brackets, context.words.fixedName)) return "";
  const organisation = context.words.organisation;
  const formBefore = rest.start === run.span.start && (followsForm(run.before, organisation.forms) || followsUnit(run.before, organisation.units));
  if (isPlaceName(tokens, rest, context.words, formBefore) || isTitle(tokens, rest, text, run.placed, context)) return "";
  if (rest.end === run.span.end && isDottedName(tokens, rest, run, organisation, formBefore)) return "";
  return longestUnknown(tokens, rest, keptHead, context);
};

/**
 * 連なりの、知っている語（文書がほかで単独で使う組織の名前と法令の名前、連なりを閉じる決まった語、職名の前後の人の名前、頭の固有名詞を含む組織の名前）を外した残りのうち、最も長いもの。
 * 安全保障理事会常任理事国は（安全保障理事会を単独で使う文書なら）「常任理事国」、日本国内閣総理大臣は「日本国」、国連安全保障理事会改革は「改革」を数える。
 * 頭に名前の無い組織の名前に普通の語が続く連なり（個人情報保護委員会公表資料）は、名前がその文書で単独で使われていなければ、まるごと数える。連なりの中ほどの、並べた物の後ろに付く語（高齢運転者等専用駐車区間の「等」）は語の終わりを、前を指す語（事業当連結会計年度の「当」）は語の頭を、漢数字の番地（二丁目）は算用数字と同じく切れ目を見せるので、その前後を別に数える。
 */
const longestUnknown = (tokens: readonly Token[], rest: Span, keptHead: string, context: RunContext): string => {
  const runTokens = coveringOf(tokens, rest).flatMap((index) => tokens.slice(index, index + 1));
  const words = runTokens.map((token) => surfaceWithin(token, rest));
  const leadingName = leadingNamedOrganisation(runTokens, context.maxKnownWords, context.words.organisation);
  const marks: BreakMarks = { suffixes: [...context.words.listSuffixes, ...context.words.references], blockUnits: context.words.blockUnits, leadingName };
  // A run as long as the text holds no known word; reading it word by word would take a pass per word.
  if (!holdsKnown(runTokens, words, [...context.terms, ...context.closingTerms, ...context.words.knownWords], marks)) return keptHead + words.join("");
  const isKnown = (start: number, end: number): boolean => {
    const piece = words.slice(start, end).join("");
    return (
      isBreakMark(runTokens, words, { start, end }, marks) ||
      context.terms.has(piece) ||
      (end === words.length && (context.words.knownWords.has(piece) || context.closingTerms.has(piece))) ||
      isTitledPerson(runTokens, words, { start, end }, context.words.knownWords, context.maxKnownWords)
    );
  };
  return unknownPieces(words, context.maxKnownWords, isKnown)
    .map((piece) => (piece.first ? keptHead + piece.text : piece.text))
    .reduce((longest, piece) => (piece.length > longest.length ? piece : longest), "");
};

const longestKanji = (sentence: Sentence, context: RunContext): string =>
  runsOf(sentence, context.profile, context.names)
    .map((run) => measuredRun(sentence.tokens, run, context))
    .reduce((longest, run) => (run.length > longest.length ? run : longest), "");

/** 見出しの中の漢字の連なり。 */
const headingRuns = (doc: ProseDocument): string[] =>
  (doc.markup?.headings ?? []).flatMap((heading) => [...heading.text.matchAll(KANJI_RUN)].map((match) => match[0]));

/** 文書の文の中の漢字の連なりと、その文の語。 */
type DocumentRun = { readonly run: KanjiRun; readonly tokens: readonly Token[] | undefined };

const documentRuns = (doc: ProseDocument, profile: DocumentProfile | undefined, names: readonly string[]): DocumentRun[] =>
  doc.sentences.flatMap((sentence) => runsOf(sentence, profile, names).map((run) => ({ run, tokens: sentence.tokens })));

/**
 * 文書の中で題として置かれた漢字の連なり: 題の置き方をした文の中の連なりと、見出しの中の連なり。
 * 同じ名前を文の中で使えば（認定職業訓練実施奨励金の支給額）、それも題の名前と読む。
 */
const titledNames = (doc: ProseDocument, runs: readonly DocumentRun[]): string[] => [
  ...runs.flatMap(({ run }) => (run.placed ? [run.text] : [])),
  ...headingRuns(doc),
];

/** 割る手がかりにする、文書が単独で使う名前の最短の字数。短い名前（事務局、理事会）は普通の語の一部にもなる。 */
const MIN_TERM_LENGTH = 6;

/**
 * 文書が単独の連なりとして使う法令・制度の名前（政治資金規正法）と、その名前の元の語（愛玩動物看護師法の「愛玩動物看護師」）のうち、
 * 字数が MIN_TERM_LENGTH から上限（max）までのもの。法令が名に取った語は、読み手がその法令の名前から知っている語。
 */
const statuteTerms = (runs: readonly DocumentRun[], fixedName: TitleWords, max: number): string[] =>
  runs.flatMap(({ run, tokens }) => {
    if (tokens === undefined || run.span === undefined) return [];
    const body = titleBody(
      coveringOf(tokens, run.span).flatMap((index) => tokens.slice(index, index + 1)),
      fixedName,
    );
    const terms = body === undefined ? [] : [run.text, body];
    return terms.filter((term) => [...term].length >= MIN_TERM_LENGTH && [...term].length <= max);
  });

/** 文書が一行の名前として置いた連なり（labelsLines）のうち MIN_TERM_LENGTH 字からのもの。文の中の連なり（〜相談電話窓口）を、その名前の後ろで割る。 */
const labelNames = (runs: readonly DocumentRun[]): string[] =>
  runs.flatMap(({ run }) => (run.label && [...run.text].length >= MIN_TERM_LENGTH ? [run.text] : []));

const nameWordsOf = (doc: ProseDocument): NameWords => {
  const patterns = (id: string): string[] => (doc.lexicons[id] ?? []).map((entry) => entry.pattern);
  const organisation: OrganisationWords = {
    forms: patterns("organisation-form"),
    closingForms: (doc.lexicons["organisation-form"] ?? []).filter((entry) => entry.position !== "before").map((entry) => entry.pattern),
    units: patterns("organisation-unit"),
  };
  return {
    topUnits: new Set(patterns("prefecture-unit")),
    organisation,
    title: { endings: patterns("title-ending") },
    fixedName: { endings: patterns("fixed-name-ending") },
    positional: patterns("calendar-unit"),
    addressee: patterns("addressee-suffix"),
    addressees: { prefixes: patterns("addressee-prefix"), titles: patterns("addressee-title"), endings: organisation.units, forms: organisation.closingForms },
    references: patterns("reference-prefix"),
    listSuffixes: [...patterns("list-suffix"), ...patterns("range-suffix"), ...patterns("breakdown-suffix")],
    blockUnits: patterns("address-block-unit"),
    knownWords: new Set(patterns("kanji-known-word")),
    designations: patterns("designation-phrase"),
    noticeEndings: patterns("notice-title-ending"),
    decisions: patterns("decision-suffix"),
  };
};

const contextOf = (doc: ProseDocument, options: DetectorOptions): RunContext => {
  const words = nameWordsOf(doc);
  const names = doc.names ?? [];
  const runs = documentRuns(doc, doc.profile, names);
  const inSentences = runs.map(({ run }) => run.text);
  const repeated = repeatedRuns(inSentences);
  return {
    profile: doc.profile,
    names,
    words,
    titled: titledNames(doc, runs),
    repeated,
    terms: new Set([
      ...standaloneNames([...inSentences, ...headingRuns(doc)], MIN_TERM_LENGTH, options.limit, [...words.organisation.units, ...words.title.endings]),
      ...statuteTerms(runs, words.fixedName, options.limit),
      ...labelNames(runs),
    ]),
    closingTerms: repeatedTerms(repeated, MIN_TERM_LENGTH, options.limit),
    presented: new Set(runs.flatMap(({ run }) => (run.quoted || run.label ? [run.text] : []))),
    headwords: isHeadwordGenre(options),
    maxKnownWords: Math.max(options.limit, ...[...words.knownWords].map((word) => [...word].length)),
  };
};

/**
 * 漢字が続くと、どこで語が切れるのか読み手が探すことになる。
 * 「情報処理推進機構認定試験」は 12 字。ひらがなを 1 つ挟むだけで読める。
 * 文献の記述（著者. 題. 出版者, 2025.）の連なりは、引いた文献の題や名前で、書き手が割れないので数えない。
 */
export const kanjiRun: Detector = (doc, options): Finding[] => {
  const context = contextOf(doc, options);
  return doc.sentences
    .filter((sentence) => !isBibliographyEntry(sentence.text))
    .map((sentence) => ({ sentence, run: longestKanji(sentence, context) }))
    .filter(({ run }) => run.length > options.limit)
    .map(({ sentence, run }) => ({
      rule: "max-kanji-continuous",
      severity: "warning",
      line: 0,
      column: 0,
      quote: sentence.text.trim(),
      values: { word: run, count: run.length, limit: options.limit, offset: sentence.span.start },
    }));
};
