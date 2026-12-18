import type { Detector, Finding, LexiconEntry, ProseDocument, Sentence, Span } from "../plugin.ts";
import { conjugatedSpansOutside } from "./conjugated-entry.ts";
import { calendarRuns, calendarUnitsOf, type CalendarUnits } from "../calendar-number.ts";
import { escapeRegExp, latinBoundaries, occurrencesOutside, type Boundary, type SpacingKind } from "../orthography.ts";
import { minorityReport, withoutSideOnTie } from "../spacing-minority.ts";
import { isWithinAny, QUOTATION_MARKS, quotedSpans } from "../quoted-span.ts";
import { digitRunAround, endsWithDivisionLabel, isNumberName, sequenceLabelStarts, type NameContext } from "../number-name.ts";
import { isSpacedLocationPart, type FloorWords } from "../location-part.ts";
import { isFieldSeparator, isNameSeparator, type OrganizationWords } from "../name-separator.ts";
import { addressSpans, clockTimeSpans, identifierSpans, isInsideSpan } from "../spacing-code.ts";
import { followsHandle, isBoundSuffix, isJoinerSpace, isLoneLetter } from "../latin-word-boundary.ts";
import { licenceNameSpans, licenceNoticeSentences } from "./licence-notice.ts";
import { followsCaptionLabel, isCitedEntryLine, isNumberTableBoundary, lineAt } from "../latin-spacing-source.ts";
import { scopedSentencesOf } from "../scoped-sentences.ts";
import { inScope } from "../text-scope.ts";

/** 書いた形の出現に、動詞の活用した形（行う → 行います）を足したもの。同じ位置は一度だけ。 */
const avoidedSpans = (sentence: Sentence, entry: LexiconEntry, use: string): Span[] => {
  const written = occurrencesOutside(sentence.text, entry.pattern, use).map((start) => ({ start, end: start + entry.pattern.length }));
  const conjugated = conjugatedSpansOutside(sentence, entry, use).filter((span) => !written.some((other) => other.start === span.start));
  return [...written, ...conjugated].toSorted((left, right) => left.start - right.start);
};

type PreferPair = { readonly entry: LexiconEntry; readonly avoid: string; readonly use: string };
type PreferHit = { readonly sentence: Sentence; readonly span: Span; readonly pair: PreferPair };

const isInsideLonger = (hit: PreferHit, other: PreferHit): boolean =>
  other.span.end - other.span.start > hit.span.end - hit.span.start && other.span.start <= hit.span.start && hit.span.end <= other.span.end;

/** 並べた書き方が重なれば（e-mail の中の mail）、長い方だけ。短い方は長い方の一部で、別の書き方ではない。 */
const sentenceHits = (sentence: Sentence, pairs: readonly PreferPair[]): PreferHit[] => {
  const hits = pairs.flatMap((pair) => avoidedSpans(sentence, pair.entry, pair.use).map((span) => ({ sentence, span, pair })));
  return hits.filter((hit) => !hits.some((other) => isInsideLonger(hit, other))).toSorted((left, right) => left.span.start - right.span.start);
};

/** An entry with a scope reads the parts it names; one without reads the body, as every entry always has. */
const scopedPreferHits = (doc: ProseDocument, pairs: readonly PreferPair[]): PreferHit[] => {
  const body = new Set(doc.sentences);
  return scopedSentencesOf(doc).flatMap(({ sentence, scopes }) =>
    sentenceHits(
      sentence,
      pairs.filter((pair) => (pair.entry.scope === undefined ? body.has(sentence) : inScope(pair.entry.scope, scopes))),
    ),
  );
};

/** チームが chaff.yaml の prefer に書いた「使わない書き方」。書いていなければ何も言わない。 */
export const preferredTerm: Detector = (doc, options): Finding[] => {
  const pairs = (options.lexicon ?? []).flatMap((entry) => (entry.instead_of === undefined ? [] : [{ entry, avoid: entry.pattern, use: entry.instead_of }]));
  const hits = pairs.every((pair) => pair.entry.scope === undefined)
    ? doc.sentences.flatMap((sentence) => sentenceHits(sentence, pairs))
    : scopedPreferHits(doc, pairs);
  if (hits.length === 0 || hits.length < options.limit) return [];
  return hits.map((hit) => ({
    rule: "",
    severity: "warning",
    line: 0,
    column: 0,
    quote: hit.sentence.text.trim(),
    values: { matched: hit.pair.avoid, preferred: hit.pair.use, count: hits.length, limit: options.limit, offset: hit.sentence.span.start + hit.span.start },
  }));
};

const KIND_NAME: Readonly<Record<SpacingKind, string>> = { letter: "英字", "before-digit": "後ろの数字", "after-digit": "前の数字" };
const KINDS: readonly SpacingKind[] = ["letter", "before-digit", "after-digit"];

type Located = { readonly sentence: Sentence; readonly offset: number; readonly kind: SpacingKind; readonly spaced: boolean };

/** 境目の隣の数字の、並びの中の 1 字の位置。数字の後ろなら左の字、数字の前なら（空白を越えた）右の字。 */
const digitBeside = (boundary: Boundary): number => {
  if (boundary.kind === "after-digit") return boundary.offset - 1;
  return boundary.spaced ? boundary.offset + 1 : boundary.offset;
};

/**
 * 文書全体で一度だけ読むもの（number-name.ts の NameContext に加えて）。calendar は日付・時刻の単位、
 * divisions は「第1節」のように「第」と番号の後ろに書く区切りの語、floors は階・部屋の番号を読む語（5階、201号室、地下 1階）、
 * organizations は組織の名前を読む語（経営企画部、株式会社）。
 */
type NumberContext = NameContext & {
  readonly calendar: CalendarUnits;
  readonly divisions: ReadonlySet<string>;
  readonly itemNumbers: ReadonlySet<string>;
  readonly floors: FloorWords;
  readonly organizations: OrganizationWords;
  /** 日本語の句をつなぐ英語の語（or、vs.）と、英字の語に付ける接尾の語（版、化）。 */
  readonly latinWords: { readonly joiners: ReadonlySet<string>; readonly boundSuffixes: ReadonlySet<string> };
  /** 図表の札（表、図）。行の頭にこれだけを書いた後ろの空白は、札と題の区切り。 */
  readonly captionLabels: ReadonlySet<string>;
};

/** 文頭の項目の番号の後ろと見る境目の位置の上限。番号は短く文の頭にあるので、これより後ろの境目は番号の後ろではない。長い文で文頭からの切り出しを繰り返さない。 */
const ITEM_NUMBER_REACH = 8;

/** 行の頭の字下げと箇条書きの印。 */
const ITEM_LEAD = /^[\s\-*+]*/u;

/**
 * 文書が項目の番号として行の頭に並べたもの（語彙表 item-number は並びの順）。行の頭に空白で本文と区切って書かれ、
 * 前か次の番号も同じように書かれているものだけ。「一」「二」は番号、前後の無い「十 GBまで」の十は数量。
 */
const numberedItems = (ordered: readonly string[], source: string): ReadonlySet<string> => {
  if (ordered.length === 0) return new Set();
  const labels = ordered.toSorted((left, right) => right.length - left.length).map(escapeRegExp);
  const atHead = new Set([...source.matchAll(new RegExp(`^[ \\t\\-*+]*(${labels.join("|")})[ \\u3000]`, "gmu"))].map((match) => match[1]));
  return new Set(ordered.filter((label, at) => atHead.has(label) && (atHead.has(ordered[at - 1]) || atHead.has(ordered[at + 1]))));
};

/** 境目が、文頭の項目の番号と本文を分ける空白か（「一 JIS」）。 */
const followsItemNumber = (text: string, boundary: Boundary, itemNumbers: ReadonlySet<string>): boolean =>
  boundary.spaced && boundary.offset <= ITEM_NUMBER_REACH && itemNumbers.has(text.slice(0, boundary.offset).replace(ITEM_LEAD, ""));

/** 文の中の日付・時刻の数の、並びの頭の位置。 */
const calendarStarts = (sentence: Sentence, units: CalendarUnits): ReadonlySet<number> =>
  new Set(calendarRuns(sentence.text, sentence.tokens, sentence.span.start, units).map(({ run }) => run.start));

/** 英数字の側が spans のどれか（メールアドレス・URL・番号）の中にある境目。 */
const besideSpan = (spans: readonly Span[], boundary: Boundary): boolean =>
  isInsideSpan(spans, boundary.offset - 1) || isInsideSpan(spans, boundary.spaced ? boundary.offset + 1 : boundary.offset);

/** 文の中で一度だけ探すもの: 日付・時刻の数の頭の位置、コロンで書いた時刻、メールアドレス・URL、予約番号や型番のような番号。 */
type SentenceCodes = {
  readonly calendar: ReadonlySet<number>;
  readonly clockTimes: readonly Span[];
  readonly addresses: readonly Span[];
  readonly identifiers: readonly Span[];
};

/**
 * 番号・識別子として書かれた数（number-name.ts）、日付・時刻の数、「第1節」の後ろの境目、文頭の項目の番号（「一 JIS」）の後ろの境目は、空け方の好みではないので数えない。
 * 日付・時刻は前の境目（「は 9月」「午後3時」「令和 3 年」）も数えない。日付はまとめて一つの書き方で、数量の空け方の票にはしない。コロンで書いた時刻（13:30）も同じ。
 * メールアドレス・URL の前後の境目も数えない（spacing-code.ts）。「予約番号 MN-48215 を」の番号の前後も、番号を文から区切る空白なので数えない。
 * 「本社 5階」のように名前の後ろに空白で区切った階・部屋の番号の前の空白も、所在の組の区切りなので数えない（location-part.ts）。
 * 「経営企画部 IR担当」のように名前だけを並べた行で、名前と名前を分ける空白も、「所属：経済学科 1年」のように項目の値の組を分ける空白も数えない（name-separator.ts）。
 */
/** 項目の番号・識別子・チャンネルや宛先の名前（#pj_oss-team）の端の境目。どれも名前や番号を閉じる空白で、空け方の好みではない。 */
const closesName = (sentence: Sentence, boundary: Boundary, context: NumberContext, codes: SentenceCodes): boolean =>
  followsItemNumber(sentence.text, boundary, context.itemNumbers) ||
  followsCaptionLabel(sentence.text, boundary, context.captionLabels) ||
  besideSpan(codes.identifiers, boundary) ||
  followsHandle(sentence.text, boundary);

const isCounted = (sentence: Sentence, boundary: Boundary, context: NumberContext, codes: SentenceCodes): boolean => {
  if (closesName(sentence, boundary, context, codes)) return false;
  if (boundary.kind !== "after-digit" && endsWithDivisionLabel(sentence.text.slice(0, boundary.offset), context.divisions)) return false;
  if (boundary.kind === "letter")
    return (
      !besideSpan(codes.addresses, boundary) &&
      !isNameSeparator(sentence.text, boundary, sentence.tokens, sentence.span.start, context.organizations) &&
      !isJoinerSpace(sentence.text, boundary, context.latinWords.joiners) &&
      !isLoneLetter(sentence.text, boundary) &&
      !isBoundSuffix(sentence.text, boundary, sentence.tokens, sentence.span.start, context.latinWords.boundSuffixes)
    );
  if (isInsideSpan(codes.clockTimes, digitBeside(boundary))) return false;
  const run = digitRunAround(sentence.text, digitBeside(boundary));
  if (run === undefined) return true;
  if (codes.calendar.has(run.start)) return false;
  if (boundary.kind === "before-digit" && isSpacedLocationPart(sentence.text, run, sentence.tokens, sentence.span.start, context.floors)) return false;
  if (isFieldSeparator(sentence.text, boundary, sentence.tokens, sentence.span.start)) return false;
  return !isNumberName(sentence.text, run, sentence.tokens, sentence.span.start, context);
};

const patternList = (doc: ProseDocument, id: string): string[] => (doc.lexicons[id] ?? []).map((entry) => entry.pattern);
const patternsOf = (doc: ProseDocument, id: string): ReadonlySet<string> => new Set(patternList(doc, id));

/** 語彙表 numbered-label のうち、番号の position 側に書く語。 */
const labelsAt = (doc: ProseDocument, position: "before" | "after"): ReadonlySet<string> =>
  new Set((doc.lexicons["numbered-label"] ?? []).filter((entry) => entry.position === position).map((entry) => entry.pattern));

/**
 * 鉤括弧で引いた題名や発言（「…ガイドライン ver. 1.1」）の中の境目。空け方は引いた元のもので、書き手の書き方ではない。
 * 括弧は日本語の字でも英数字でもないので、境目はまるごと括弧の中か外にある。
 */
const isQuoted = (quoted: readonly Span[], boundary: Boundary): boolean => isWithinAny(quoted, { start: boundary.offset, end: boundary.offset });

/**
 * リンクの文字や利用許諾の正式な名前の中の境目。リンクの文字は引いた記事や資料の題であることが多く、空け方は元のものなので、鉤括弧の中と同じに数えない。
 * 外側の端（「を [記事]」の空白）は書き手の空け方なので数える。at と spans は同じ座標の位置。
 */
const isBetweenEnds = (spans: readonly Span[], at: number): boolean => spans.some((span) => span.start < at && at < span.end);

const findingAt = (entry: Located, values: Finding["values"], variant?: string): Finding => ({
  rule: "",
  severity: "warning",
  line: 0,
  column: 0,
  quote: entry.sentence.text.trim(),
  ...(variant === undefined ? {} : { variant }),
  values: { ...values, offset: entry.sentence.span.start + entry.offset },
});

/** 一つの種類の境目の指摘。少ないほうを 1 箇所ずつか、書き方が二通りあれば 1 件で（spacing-minority.ts）。同数ならどちらの側にも立たない。 */
const findingsOf = (kind: SpacingKind, ofKind: readonly Located[], limit: number): Finding[] => {
  const report = withoutSideOnTie(minorityReport(ofKind, limit), ofKind);
  if (report === undefined) return [];
  if (report.mode === "mixed") {
    const { first, odd, spaced, touching } = report;
    return [findingAt(first, { kind: KIND_NAME[kind], spaced, touching, count: odd, of: ofKind.length, limit }, "mixed")];
  }
  const minority = report.odd[0]?.spaced ?? false;
  return report.odd.map((entry) =>
    findingAt(entry, {
      kind: KIND_NAME[kind],
      style: minority ? "空けています" : "詰めています",
      usual: minority ? "詰める" : "空ける",
      count: report.odd.length,
      of: ofKind.length,
      limit,
    }),
  );
};

/**
 * 日本語と英字・数字のあいだを、空けるか詰めるか。文書の中で混ざっていたら、少ないほうを指摘する。
 * どちらが正しいかは決めない。決めるのはチームで、chaff はそろっているかだけを見る。
 */
export const latinSpacing: Detector = (doc, options): Finding[] => {
  // 覆った文（prose）で探す。コードの中の「1 件」は並びに入れない。
  const context: NumberContext = {
    sequence: sequenceLabelStarts(doc.prose ?? doc.source),
    topUnits: patternsOf(doc, "prefecture-unit"),
    labelWords: labelsAt(doc, "before"),
    calendar: calendarUnitsOf(doc),
    divisions: labelsAt(doc, "after"),
    itemNumbers: numberedItems(patternList(doc, "item-number"), doc.prose ?? doc.source),
    floors: { units: patternsOf(doc, "floor-unit"), levels: patternsOf(doc, "floor-level") },
    organizations: { units: patternsOf(doc, "organization-unit"), forms: patternList(doc, "company-form") },
    latinWords: { joiners: patternsOf(doc, "latin-joiner"), boundSuffixes: patternsOf(doc, "latin-bound-suffix") },
    captionLabels: patternsOf(doc, "figure-label"),
  };
  // 文書の最後の利用条件の断り書き（クリエイティブ・コモンズ 表示 4.0 国際）は、掲載先の書き方で書き手の空け方ではない。
  const licence = licenceNoticeSentences(doc, doc.lexicons["licence-word"] ?? []);
  const licenceNames = doc.lexicons["licence-name"] ?? [];
  const accessLabels = patternList(doc, "access-date-label");
  const located: Located[] = doc.sentences.flatMap((sentence) => {
    if (licence.has(sentence)) return [];
    // 「」『』のほか、“”で引いた題名（“パブリック・ドメイン・マーク 1.0 全世界コモンズ証”）も元の書き方。
    const quoted = quotedSpans(sentence.text, QUOTATION_MARKS);
    const named = licenceNameSpans(sentence.text, licenceNames);
    const codes = {
      calendar: calendarStarts(sentence, context.calendar),
      clockTimes: clockTimeSpans(sentence.text),
      addresses: addressSpans(sentence.text),
      identifiers: identifierSpans(sentence.text),
    };
    return (
      latinBoundaries(sentence.text, doc.source.slice(sentence.span.start, sentence.span.end))
        .filter((boundary) => !isQuoted(quoted, boundary) && !isBetweenEnds(doc.links, sentence.span.start + boundary.offset))
        .filter((boundary) => !isBetweenEnds(named, boundary.offset))
        .filter((boundary) => !isCitedEntryLine(lineAt(doc.source, sentence.span.start + boundary.offset), accessLabels))
        // 変換で一続きになった数の表の、升の区切りの空白。
        .filter((boundary) => !isNumberTableBoundary(sentence.text, boundary))
        .filter((boundary) => isCounted(sentence, boundary, context, codes))
        .map((boundary) => ({ sentence, ...boundary }))
    );
  });
  return KINDS.flatMap((kind) =>
    findingsOf(
      kind,
      located.filter((entry) => entry.kind === kind),
      options.limit,
    ),
  );
};
