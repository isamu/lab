import { lengthOf, proseText } from "../measure.ts";
import { cleftFocus } from "./cleft-focus.ts";
import { newContentMorphemes } from "./content-morphemes.ts";
import { echoedHeadingUnits, trigrams } from "./heading-overlap.ts";
import { fieldValueStart } from "./field-label.ts";
import { formValueTokens, isFormBlock } from "./form-line.ts";
import { titleTokens } from "../heading-label.ts";
import { announcerWords, makesClaim } from "./heading-claim.ts";
import { handsOver } from "./lead-in.ts";
import { holdsLink, namesLocation } from "./location-pointer.ts";
import { withoutQuotedVariants } from "./quoted-variant.ts";
import { namesHeadingSubject } from "./subject-name-line.ts";
import { opensWithMisreadImperative } from "./technical-docs.ts";
import type { Detector, Finding, LengthUnit, ProseDocument, Section, Sentence, Token } from "../plugin.ts";

/** 見出しが短すぎると、偶然の一致で 100% になる。これ未満の見出しは見ない。 */
const MIN_GRAMS = 4;

/**
 * Jaccard ではなく包含率を使う。
 *
 * この rule が測りたいのは「見出しのどれだけが繰り返されたか」であって、
 * 両者がどれだけ似ているかではない。見出しを丸ごと含んだうえで説明を続ける文は、
 * 文が長いというだけで Jaccard が下がってしまい、いちばん典型的な反復を取り逃す。
 * （「## キャッシュの仕組み」→「キャッシュの仕組みについて説明します。」で Jaccard 44%）
 */
const containment = (heading: Set<string>, sentence: Set<string>): number => {
  if (heading.size < MIN_GRAMS || sentence.size === 0) return 0;
  return [...heading].filter((gram) => sentence.has(gram)).length / heading.size;
};

/**
 * 見出しの語を含んでいても、文がそのぶん以上に中身を足していれば「何も受け取れない」ではない。
 *
 * 実文書（英語 11 本）で測ったら、この条件なしでは 72.7% の文書が該当した。
 * 「## ToolsAgent」に対する「GraphAI provides ToolsAgent components that use LLMs to…」は
 * 見出しの語を含むが、読み進める価値がある。見出し以外の中身の量で分ける。
 */
const NEW_MATERIAL = { word: 6, char: 20 };

/**
 * 空白で語を分けない言語は、品詞が読めれば文字ではなく見出しに無い内容語で測る。文字数は中身の量を言わない:
 * 「会社に勤めています」は 9 文字で 会社・勤める を足し、「について説明します」は同じ 9 文字で 説明 しか足さない。
 * 内容語 2 つで足りる（こころさんのお父さんは、会社に勤めています。）。日本語の corpus で測った（yarn corpus）。
 */
const NEW_CONTENT_MORPHEMES = 1;

/** 重なりを測る見出し。頭の番号の札（例 3：、Step 3:、1.）は本文で繰り返されないので、数えると短い見出しほど重なりが下がる。 */
const measuredHeading = (section: Section): string => section.unlabeledHeading ?? section.heading;

/**
 * 内容を測る文の語。分裂文（いちばん大きく変わったのは、季節の移り変わりに気づくようになったことだ。）は焦点の語だけ:
 * 主題の節は焦点を差し出すだけで、焦点が見出しを言い直していれば、文は見出しを繰り返している。
 */
const statedTokens = (doc: ProseDocument, sentence: Sentence): readonly Token[] | undefined => {
  const focus = cleftFocus(sentence.text, doc.lexicons["cleft-frame"] ?? []);
  if (sentence.tokens === undefined || focus === undefined) return sentence.tokens;
  const [start, end] = [sentence.span.start + focus.start, sentence.span.start + focus.end];
  return sentence.tokens.filter((token) => token.span.start >= start && token.span.end <= end);
};

const addsLittle = (doc: ProseDocument, section: Section, unit: LengthUnit): boolean => {
  const first = section.firstSentence;
  if (first === undefined) return false;
  const stated = statedTokens(doc, first);
  if (unit === "char" && stated !== undefined && section.headingTokens !== undefined)
    return newContentMorphemes(titleTokens(section.heading, measuredHeading(section), section.headingTokens), stated) <= NEW_CONTENT_MORPHEMES;
  return lengthOf(first, unit) - echoedHeadingUnits(measuredHeading(section), proseText(first), unit) <= NEW_MATERIAL[unit];
};

/** 最初の文が、同じ節の後ろ（箇条書き・表・コード）へ読者を渡している。 */
const leadsIn = (doc: ProseDocument, section: Section, phrases: readonly string[]): boolean => {
  const first = section.firstSentence;
  return first !== undefined && handsOver(first.text, doc.source.slice(first.span.end, section.span.end), phrases);
};

/**
 * 最初の文が、中身の置き場所（ページの外へのリンク・URL・コードで書いたファイルのパス）へ読者を渡している。
 * 置き場所はコードやリンク先として本文から外れるので、残った文（The full reference is in .）は見出しの語だけに見える。
 */
const pointsElsewhere = (doc: ProseDocument, section: Section): boolean => {
  const first = section.firstSentence;
  return first !== undefined && (holdsLink(doc.source, first.span, doc.links) || namesLocation(doc.source.slice(first.span.start, first.span.end)));
};

/**
 * 最初の文が、見出しに無い述語で見出しの主題について何かを述べている（## Charges → All charges include sales tax.）。
 * 予告や指示の語（covers, below, 説明, 以下）だけを述語にする文は、見出しを言い直しているだけで繰り返し。
 */
const statesClaim = (doc: ProseDocument, section: Section): boolean => {
  const stated = section.firstSentence === undefined ? undefined : statedTokens(doc, section.firstSentence);
  if (stated === undefined || section.headingTokens === undefined) return false;
  const heading = titleTokens(section.heading, measuredHeading(section), section.headingTokens);
  return makesClaim(heading, stated, announcerWords(doc.lexicons["heading-announcer"] ?? []));
};

/** A figure, with its thousands separators (1,320,000), compared without them. */
const FIGURE = /\p{Nd}+(?:[,，]\p{Nd}{3})*/gu;
/** Note marks are not figures: [^1], ※1, <sup>1</sup>. */
const NOTE_MARK = /\[\^[^\]]*\]|※\p{Nd}+|<sup>[^<]*<\/sup>/gu;

const figuresOf = (text: string): string[] => (text.replace(NOTE_MARK, "").match(FIGURE) ?? []).map((figure) => figure.replace(/[,，]/gu, ""));

/**
 * 最初の文が、見出しに無い数（金額・番号・日付）を述べている。見出しが約束した中身そのもので（## 見積金額 → 見積金額は1,320,000円です。
 * Invoice → Invoice number: INV-2026-0318）、語が重なっても読者は何かを受け取る。
 */
export const statesFigure = (heading: string, sentence: string): boolean => {
  const inHeading = new Set(figuresOf(heading));
  return figuresOf(sentence).some((figure) => !inHeading.has(figure));
};

/**
 * 最初の文が、見出しに無い名前や値を書いた、名前だけの行（レターヘッド）か項目と値の行（Customer: Laura Pennington）。
 * 書式の頭で、見出しを言い直す文ではない。見出しをそのまま写した行（### 環境情報学研究科 → 環境情報学研究科、詳細：〈見出し〉）は繰り返し。
 */
const opensForm = (section: Section): boolean => {
  const first = section.firstSentence;
  if (first?.tokens === undefined || section.headingTokens === undefined || !isFormBlock(first.text, first.span.start, first.tokens)) return false;
  const heading = titleTokens(section.heading, measuredHeading(section), section.headingTokens);
  return newContentMorphemes(heading, formValueTokens(first.text, first.span.start, first.tokens)) > 0;
};

/** 最初の行が、見出しが扱うものの名前だけ（リンクや添付の札、見出しの名の一覧）。見出しを言い直す文ではない。 */
const namesSubject = (doc: ProseDocument, section: Section): boolean => {
  const first = section.firstSentence;
  if (first?.tokens === undefined || section.headingTokens === undefined) return false;
  const heading = titleTokens(section.heading, measuredHeading(section), section.headingTokens);
  const announcing = announcerWords(doc.lexicons["heading-announcer"] ?? []).announcing;
  return namesHeadingSubject(measuredHeading(section), heading, first.text, first.span.start, first.tokens, announcing);
};

/** What a heading or a sentence opens with, past marks and numbers. */
const OPENING_SKIPPED: ReadonlySet<string> = new Set(["PUNCT", "SYM", "NUM", "X", "SPACE"]);

const headOf = (tokens: readonly Token[]): Token | undefined => tokens.find((token) => !OPENING_SKIPPED.has(token.pos));

/** An order: a verb in its base form at the head, or one the tagger read as an adjective before an article (Open the file). */
const givesOrder = (tokens: readonly Token[]): boolean => {
  const head = headOf(tokens);
  return (head?.pos === "VERB" && head.surface.toLowerCase() === head.lemma) || opensWithMisreadImperative(tokens);
};

/**
 * A tutorial step: the heading names an instruction (## Open the Dashboard) and the first sentence gives it (Open the
 * Kubernetes dashboard.). The reader is told to act, not handed the heading back.
 */
const instructsStep = (section: Section): boolean => {
  const tokens = section.firstSentence?.tokens;
  if (tokens === undefined || section.headingTokens === undefined || !givesOrder(tokens)) return false;
  return headOf(section.headingTokens)?.surface.toLowerCase() === headOf(tokens)?.surface.toLowerCase();
};

/** 述語の品詞。項目名にあれば、コロンの前は名前ではなく文の頭（The following expenses require receipts:）。 */
const PREDICATE_POS: ReadonlySet<string> = new Set(["VERB", "AUX"]);

/**
 * 行頭の項目名（Current project status: Ongoing）を除いた文。報告の書式が見出しの語で項目を立てるのは書式で、書き手が言ったのは値。
 * 品詞が読めなければ、項目名かどうか決められないので除かない。
 */
const withoutFieldLabel = (sentence: Sentence): string => {
  const valueStart = fieldValueStart(sentence.text);
  if (valueStart === undefined || sentence.tokens === undefined) return sentence.text;
  const labelEnd = sentence.span.start + valueStart;
  const isClause = sentence.tokens.some((token) => token.span.start < labelEnd && PREDICATE_POS.has(token.pos));
  return isClause ? sentence.text : sentence.text.slice(valueStart);
};

/** 見出しとの重なりを測る文。用語集や表記の手引きは見出しの語の別の書き方を引用する（Not “datacentre”）ので、それは数えない。 */
const echoedText = (section: Section): string =>
  section.firstSentence === undefined ? "" : withoutQuotedVariants(withoutFieldLabel(section.firstSentence), measuredHeading(section));

export const headingEcho: Detector = (doc, options): Finding[] => {
  const leadIns = (doc.lexicons["lead-in"] ?? []).map((entry) => entry.pattern);
  return doc.sections
    .filter((section) => section.heading.length > 0 && section.firstSentence !== undefined && addsLittle(doc, section, doc.lengthUnit))
    .filter(
      (section) =>
        !leadsIn(doc, section, leadIns) &&
        !pointsElsewhere(doc, section) &&
        !statesFigure(section.heading, section.firstSentence?.text ?? "") &&
        !opensForm(section) &&
        !namesSubject(doc, section) &&
        !instructsStep(section),
    )
    .map((section) => ({ section, overlap: Math.round(containment(trigrams(measuredHeading(section)), trigrams(echoedText(section))) * 100) }))
    .filter(({ overlap }) => overlap >= options.limit)
    .filter(({ section }) => !statesClaim(doc, section))
    .map(({ section, overlap }) => ({
      rule: "heading-echo",
      severity: "warning",
      line: 0,
      column: 0,
      quote: section.firstSentence?.text.trim() ?? "",
      values: { heading: section.heading, count: overlap, limit: options.limit, offset: section.firstSentence?.span.start ?? section.span.start },
    }));
};
