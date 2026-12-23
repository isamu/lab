import { proseText } from "../measure.ts";
import { dateSpans, wordsOf } from "./structure.ts";
import { lexiconNotationOf, sourceNotAcronymSpans, unreportedAcronymSpans, type NotAcronymSpans } from "./acronym-context.ts";
import { titledCodeSpans } from "./titled-code-citation.ts";
import { abbreviates, expansionAt, termEntryAcronyms, type DefinitionWords, type ExpandedAt } from "./acronym-expansion.ts";
import { parentItemAcronyms } from "./acronym-parent-item.ts";
import { nameHeadAcronyms } from "./acronym-name-head.ts";
import { shortNameAcronyms } from "./acronym-short-name.ts";
import { bracketFormAcronyms } from "./acronym-bracket-forms.ts";
import { isCoveredByParts, isExplained } from "./acronym-compound.ts";
import { statedAcronyms } from "./acronym-definition.ts";
import { statedAt } from "./acronym-statement.ts";
import { isBracketed, isInHeading, isNamePart } from "./acronym-lone.ts";
import { layoutAcronyms } from "./acronym-layout.ts";
import { linkedListTerms } from "./acronym-link.ts";
import { quotedWordLabels } from "./acronym-word-label.ts";
import { headingSeries } from "./acronym-series.ts";
import { citationSpans } from "./acronym-name.ts";
import { referenceEntryLabels } from "./reference-entry.ts";
import { designationSpans } from "./designation.ts";
import {
  caseVariantsIn,
  spelledOutAcronyms,
  writtenAsCamelNameIn,
  writtenAsLetterAndWordIn,
  writtenAsWordIn,
  writtenInLowerCaseIn,
} from "./acronym-mention.ts";
import { conjugatedForms } from "./conjugated-form.ts";
import { knownByDocument } from "./acronym-known.ts";
import { explainedInText, headingsSpellingOut, namesWrittenOut, paragraphPassages } from "./acronym-gloss.ts";
import { fileTypeNames, type AcronymUse } from "./acronym-file-type.ts";
import { nameSpans } from "../team-names.ts";
import { DASH, introducesList, opensLine } from "./lead-in-dash.ts";
import type { Detector, Finding, ProseDocument, Sentence } from "../plugin.ts";

const PER = 1000;

/**
 * これより短い文書では密度が暴れる。1 個で「1000 あたり 100」になる。
 * 単位は言語で違うので、床も分ける。英語の 200 語と日本語の 200 文字では長さが桁で違う。
 */
export const MIN_DOCUMENT_LENGTH = { word: 200, char: 500 };

const bodyOf = (doc: ProseDocument): string => doc.sentences.map(proseText).join(" ");

/** 全角の英数字を半角に（ＩＣＯ（Initial Coin Offering）の ＩＣＯ を ICO と読む）。1 文字ずつ置き換えるので位置は変わらない。 */
const FULL_WIDTH_ALNUM = /[Ａ-Ｚａ-ｚ０-９]/gu;
const FULL_WIDTH_OFFSET = 0xfee0;
const halfWidth = (text: string): string => text.replaceAll(FULL_WIDTH_ALNUM, (character) => String.fromCharCode(character.charCodeAt(0) - FULL_WIDTH_OFFSET));

type Hit = { readonly sentence: Sentence; readonly offset: number };

const findIn = (doc: ProseDocument, pattern: RegExp): Hit[] =>
  doc.sentences.flatMap((sentence) => [...sentence.text.matchAll(pattern)].map((match) => ({ sentence, offset: sentence.span.start + (match.index ?? 0) })));

const density = (doc: ProseDocument, count: number): number => {
  const length = wordsOf(doc);
  return length === 0 ? 0 : Math.round((count / length) * PER);
};

/**
 * 絵文字と装飾記号。1 つなら親しみだが、並ぶと文字そのものが読めなくなる。
 * 件数ではなく密度で見る。長い文書ほど当たるのを避けるため（bold-density と同じ）。
 */
const EMOJI = /\p{Extended_Pictographic}|[←-⇿☀-➿]/gu;
const ARROW = /^[←-⇿]$/u;
const WORD_END = /[\p{L}\p{N}*_)\]"'’”]$/u;
const WORD_START = /^[\p{L}\p{N}*_(["'‘“]/u;

/** 語と語の間の矢印（Settings → Printers、A→B）。メニューの道筋や流れを示す区切りで、飾りではない。行頭の矢印（→ 詳しくはこちら）は飾り。 */
const isArrowBetween = (hit: Hit): boolean => {
  const text = hit.sentence.text;
  const at = hit.offset - hit.sentence.span.start;
  return ARROW.test(text[at] ?? "") && WORD_END.test(text.slice(0, at).trimEnd()) && WORD_START.test(text.slice(at + 1).trimStart());
};

export const emojiDensity: Detector = (doc, options): Finding[] => {
  const hits = findIn(doc, EMOJI).filter((hit) => !isArrowBetween(hit));
  const first = hits[0];
  const rate = density(doc, hits.length);
  if (wordsOf(doc) < MIN_DOCUMENT_LENGTH[doc.lengthUnit] || first === undefined || rate <= options.limit) return [];
  return [
    {
      rule: "emoji-density",
      severity: "info",
      line: 0,
      column: 0,
      quote: first.sentence.text.trim(),
      values: { count: hits.length, density: rate, limit: options.limit, offset: first.offset },
    },
  ];
};

/**
 * 略語が初出で展開されているか。「CI」だけでは、読む人によって指すものが違う。
 * 展開は「略語の直前か直後の括弧」か「括弧の中の略語」で書かれる。
 *
 * & で繋いだ大文字は 1 語として読む（ATT&CK、M&IE）。割ると CK や IE が別の略語に見える。
 * - で繋いだ略語どうしも 1 語（RT-PCR）。割ると RT が別の略語に見える。数字を含むもの（COVID-19）は識別子として外す。
 * 下付きの数字が続く大文字は化学式（CO₂、SO₄）で、説明を待つ略語ではない。数字や小文字が続くもの（CO2、NOx）と同じく語の途中と読む。
 */
const EDGE_BEFORE = String.raw`(?<![A-Za-z0-9_&])`;
const EDGE_AFTER = String.raw`(?![A-Za-z0-9_&\u2080-\u2089])`;
/** 略語として読む大文字の長さの上限。これより長い大文字の語（BILLING）は、普通の語を大文字で書いたもの。 */
const ACRONYM_MAX = 6;
const ACRONYM_PART = String.raw`(?:[A-Z]+(?:&[A-Z]+)+|[A-Z]{2,${ACRONYM_MAX}})`;
const ACRONYM = new RegExp(String.raw`${EDGE_BEFORE}${ACRONYM_PART}(?:-${ACRONYM_PART})*${EDGE_AFTER}`, "gu");

/**
 * 大文字で書かれていても略語ではないもの。
 *
 * 大文字だけの語が 3 つ以上、空白と引用符だけを挟んで続くのは強調（免責の定型文など）。
 * 強調は読点や括弧をまたいで続くので（THE AUTHOR, THE COMPANY (IF ANY)）、そういう続きを含む
 * 「大文字以外の文字を含まない一続き」を丸ごと強調と見なす。小文字の語が挟まれば切れるので、
 * 「SRE, SLO, MTTR」のような略語の並びは残る。引用符に包まれた大文字の句（“AS IS”）も強調。
 * 2 語でも、片方が略語にしては長い語なら強調（BILLING CODE）。どちらも 5 字以上の 2 語（MIRAI SCHOOL、UNITED STATES）は
 * 大文字で書いた名前や語で、略語がそう並ぶことはない。略語 2 つの並び（NIST SP、FEMA NFIP）は残る。
 */
const CAPS_WORD = String.raw`[A-Z]+(?:&[A-Z]+)*`;
const LONG_CAPS_WORD = String.raw`[A-Z]{${ACRONYM_MAX + 1},}`;
const WORD_PAIR_MIN = 5;
const WORD_PAIR_PART = String.raw`[A-Z]{${WORD_PAIR_MIN},}`;
const CAPS_GAP = String.raw`[\s"“”'‘’]+`;
const SHOUTED_RUN = new RegExp(String.raw`${EDGE_BEFORE}${CAPS_WORD}(?:${CAPS_GAP}${CAPS_WORD}){2,}${EDGE_AFTER}`, "u");
/** ハイフンで繋いだ大文字（LOW-MELT PARAFFINS の LOW-MELT）は、2 語の強調の 1 語。 */
const CAPS_COMPOUND = String.raw`${CAPS_WORD}(?:-${CAPS_WORD})*`;
/** 2 語の強調は、その 2 語だけを外す。続きまで外すと、区切りの後ろの略語（NEW GUIDELINES: SRE）まで消える。 */
const SHOUTED_PAIR = new RegExp(
  String.raw`${EDGE_BEFORE}(?:${LONG_CAPS_WORD}${CAPS_GAP}${CAPS_COMPOUND}|${CAPS_COMPOUND}${CAPS_GAP}${LONG_CAPS_WORD}|${WORD_PAIR_PART}${CAPS_GAP}${WORD_PAIR_PART})${EDGE_AFTER}`,
  "gu",
);
const UNCASED_STRETCH = /(?:[A-Z]|\P{L})+/gu;
const QUOTED_CAPS = new RegExp(String.raw`["“'‘]${CAPS_WORD}(?:\s+${CAPS_WORD})+["”'’]`, "gu");

/** RFC 2119 の要件語。定義された普通の語で、1 語でも強調でも現れる。 */
const REQUIREMENT_WORD = new RegExp(
  String.raw`${EDGE_BEFORE}(?:(?:MUST|SHALL|SHOULD)(?:\s+NOT)?|NOT\s+RECOMMENDED|REQUIRED|RECOMMENDED|MAY|OPTIONAL)${EDGE_AFTER}`,
  "gu",
);

/**
 * - か . で繋がり、数字を含む識別子（AC-2、MS.TEAMS.1.1v1、REC-webstorage-20160419）。大文字の部品は略語ではない。
 * - の後ろの部品は小文字で始まってもよい。
 */
const IDENTIFIER = /(?<![A-Za-z0-9_&.-])[A-Z0-9][A-Za-z0-9]*(?:\.[A-Z0-9][A-Za-z0-9]*|-[A-Za-z0-9][A-Za-z0-9]*)+/gu;
/** 識別子の頭の大文字を、その前にもう一度書いた語（WD WD-CSP3-20160913、CR CR-referrer-policy-20170126）。識別子の種類の印。 */
const IDENTIFIER_KIND = /(?<![A-Za-z0-9_&.-])(?<kind>[A-Z]{2,}) \k<kind>-(?=[A-Za-z0-9-]*\d)[A-Za-z0-9-]+(?![\w&])/gu;

/** Creative Commons のライセンス名。CC と BY は 1 つの名前の部品。 */
const LICENCE = new RegExp(String.raw`${EDGE_BEFORE}CC BY(?:-(?:SA|NC|ND))*${EDGE_AFTER}`, "gu");

type Span = { readonly start: number; readonly end: number };

const spanOf = (match: RegExpExecArray): Span => ({ start: match.index, end: match.index + match[0].length });

const spansOf = (text: string, notation: NotAcronymSpans): Span[] => [
  ...[...text.matchAll(UNCASED_STRETCH)].filter((match) => SHOUTED_RUN.test(match[0])).map(spanOf),
  ...[...text.matchAll(IDENTIFIER)].filter((match) => /\d/u.test(match[0])).map(spanOf),
  ...[...text.matchAll(IDENTIFIER_KIND)].map(spanOf),
  ...designationSpans(text),
  ...[SHOUTED_PAIR, QUOTED_CAPS, REQUIREMENT_WORD, LICENCE].flatMap((pattern) => [...text.matchAll(pattern)].map(spanOf)),
  ...notation(text),
];

type AcronymHit = { readonly word: string; readonly hit: Hit };

/**
 * 言語パッケージが、大文字で書いて強調した普通の語（will NEVER call）と読んだ語。辞書がその語を名前になり得ない品詞でしか
 * 知らないときだけ、そう読む。品詞を持たない言語パッケージでは何も外れない。
 */
const isEmphasised = (sentence: Sentence, offset: number): boolean =>
  (sentence.tokens ?? []).some((token) => token.span.start === offset && token.features?.["Emph"] === "Yes");

/** チームが並べた名前の中の略語（NTT Docomo の NTT）は、名前の一部であって説明を待つ略語ではない。 */
const acronymsOf = (doc: ProseDocument, notation: NotAcronymSpans): AcronymHit[] =>
  doc.sentences.flatMap((sentence) => {
    const excluded = [...spansOf(sentence.text, notation), ...nameSpans(sentence.text, doc.names ?? [])];
    return [...sentence.text.matchAll(ACRONYM)]
      .filter((match) => !excluded.some((span) => span.start <= match.index && match.index + match[0].length <= span.end))
      .map((match) => ({ word: match[0], hit: { sentence, offset: sentence.span.start + match.index } }))
      .filter(({ hit }) => !isEmphasised(hit.sentence, hit.offset));
  });

/** 略語のすぐ前と後ろの文字列と、後ろに始まる語の品詞。 */
const fileUseOf = ({ word, hit }: AcronymHit): AcronymUse => {
  const start = hit.offset - hit.sentence.span.start;
  const next = (hit.sentence.tokens ?? []).find((token) => token.span.start >= hit.offset + word.length);
  const { text } = hit.sentence;
  return { word, preceding: text.slice(Math.max(0, start - 2), start), following: text.slice(start + word.length), nextPos: next?.pos };
};

/** 略語ごとの、最初に現れた所。 */
const firstHits = (hits: readonly AcronymHit[]): Map<string, Hit> => {
  const seen = new Map<string, Hit>();
  hits.forEach(({ word, hit }) => {
    if (!seen.has(word)) seen.set(word, hit);
  });
  return seen;
};

/**
 * 範囲の外の略語。日付の中の月（SEP 01, 2022）は略語ではない。文献一覧の誌名や会議名（Appeared in: LREC 2008.）は
 * 引いた文献の書き方で、本文が説明する略語ではない。
 */
const outsideSpans = (hits: readonly AcronymHit[], spans: readonly Span[]): AcronymHit[] =>
  hits.filter(({ hit }) => !spans.some((span) => span.start <= hit.offset && hit.offset < span.end));

/**
 * どこか 1 か所で展開してあればよい。初出が節の見出し代わりの語（「5.3. DPA.」）で、
 * 展開がその直後の文にあることが契約書では普通にある。見るのは語として現れた所だけ（CISA の中の CI は見ない）。
 * 複数形（Special Interest Groups (SIGs)）の展開は、s の無い略語（SIG）の展開でもある。
 */
const isExpanded = (body: string, acronym: string, expandedAt: ExpandedAt): boolean =>
  [...body.matchAll(new RegExp(`${EDGE_BEFORE}${acronym}s?${EDGE_AFTER}`, "gu"))].some((match) => expandedAt(body, match[0], match.index));

/**
 * 見出しは文にならないので、見出しの中の展開（Maximum Envelope of Water (MEOW) runs）は見出しの文字列で探す。
 * 見出しの括弧は添え書き（Your Own AI (LLM)、(Beta)）にも使うので、見出しの語から略語の文字が順に拾えるときだけ認める。
 */
const expandsInHeading = (heading: string, acronym: string, expandedAt: ExpandedAt): boolean =>
  isExpanded(heading, acronym, expandedAt) && abbreviates(heading.replaceAll(acronym, " "), acronym);

const patternsOf = (doc: ProseDocument, id: string): string[] => (doc.lexicons[id] ?? []).map((entry) => entry.pattern);

/**
 * 法令集の名前（CFR）を、この文書が引用の形（12 CFR 1005.20）で書いているなら、引用の外（the List of CFR Sections Affected）でも
 * 読み手の知る名前と読む。引用の形で書いていない文書の CFR は略語のまま数える。
 */
const citedSeriesOf = (doc: ProseDocument, body: string): string[] =>
  patternsOf(doc, "citation-series").filter((series) => citationSpans(body, [series]).length > 0 || titledCodeSpans(body, [series]).length > 0);

const notationOf = (doc: ProseDocument): NotAcronymSpans => lexiconNotationOf((id) => patternsOf(doc, id));

/** 定義の語。定義の動詞は、語彙表の形（という）と、この文書で活用して書かれた形（といいます）の両方で照らす。 */
const definitionWordsOf = (doc: ProseDocument): DefinitionWords => {
  const verbs = patternsOf(doc, "definition-verb");
  const alternatives = patternsOf(doc, "definition-alternative");
  return { markers: patternsOf(doc, "definition-marker"), verbs: [...verbs, ...conjugatedForms(doc.sentences, verbs)], alternatives };
};

/** 括弧で展開した略語と、文や記号で定義した略語（QPV is the Quay Port Village scheme、the harbour log (or HARLOG)、“QPV” = Quay Port Village）。 */
const expandedAtOf = (doc: ProseDocument): ExpandedAt => {
  const bracketed = expansionAt(definitionWordsOf(doc));
  const stated = statedAt({
    copulas: patternsOf(doc, "acronym-copula"),
    alternatives: patternsOf(doc, "definition-alternative"),
    leads: patternsOf(doc, "symbol-definition-lead"),
  });
  return (body, acronym, at) => bracketed(body, acronym, at) || stated(body, acronym, at);
};

/** 数える略語のすべての所。文書全体で読む書き方の範囲（所在地、文献一覧）と、編と区分で引く法令集（21 CFR subpart J）の中は外す。 */
const countedHitsOf = (doc: ProseDocument): AcronymHit[] =>
  outsideSpans(acronymsOf(doc, notationOf(doc)), [
    ...sourceNotAcronymSpans(doc.source, (id) => patternsOf(doc, id)),
    ...titledCodeSpans(doc.source, patternsOf(doc, "citation-series")),
  ]);

/** 文書が自分で知らせた語と、語彙表の略語ではない語（HTTP のメソッド名、SQL のキーワード、税の名前）。 */
const knownWordsOf = (doc: ProseDocument): string[] => [
  ...knownByDocument(doc.source, doc.links, patternsOf(doc, "abbreviation-noun")),
  ...["http-method", "sql-keyword", "tax-code"].flatMap((id) => patternsOf(doc, id)),
];

const acronymFinding = (acronym: string, hit: Hit, count: number, limit: number): Finding => ({
  rule: "undefined-acronym",
  severity: "info",
  line: 0,
  column: 0,
  quote: hit.sentence.text.trim(),
  values: { word: acronym, count, limit, offset: hit.offset },
});

const isNamePartAt = (acronym: string, hit: Hit): boolean => {
  const start = hit.offset - hit.sentence.span.start;
  return isNamePart(hit.sentence.text, start, start + acronym.length);
};

/**
 * 展開する文書の、展開しなかった 1 つとして指すか。名前の一部の略語（SRI International）と見出しに出る略語は指さない。
 * ただし文書がどこかで名前を書き出した略語（Technology Transformation Services と TTS Engineering）は、書き手の略で、結び付けなかった抜け。
 */
const isReportedAlone =
  (named: ReadonlySet<string>, headings: readonly string[]) =>
  ([acronym, hit]: readonly [string, Hit]): boolean =>
    (named.has(acronym) || !isNamePartAt(acronym, hit)) && !isInHeading(headings, acronym);

/** 説明の無い略語。接頭辞を頭に付けた語（NON-COGS）は、後ろの略語が説明済みか単独でも現れるなら、そちらで数える。 */
const unexplainedOf = (acronyms: readonly string[], explainedAlone: (word: string) => boolean, prefixes: ReadonlySet<string>): Set<string> => {
  const standing = new Set(acronyms);
  const coveredPart = (part: string): boolean => standing.has(part) || explainedAlone(part);
  return new Set(acronyms.filter((acronym) => !isExplained(acronym, explainedAlone) && !isCoveredByParts(acronym, coveredPart, prefixes)));
};

/** 書いたままで説明済みか、文書が語として・小文字で・字と語に分けて書いたか、大文字の違うだけの書き方で説明済みか。語ごとに一度だけ調べる。 */
const explainedAloneOf = (wholeText: string, explainedAsWritten: (word: string) => boolean): ((word: string) => boolean) => {
  const explained = new Map<string, boolean>();
  return (word) => {
    const known =
      explained.get(word) ??
      (explainedAsWritten(word) ||
        writtenAsWordIn(wholeText, word) ||
        writtenInLowerCaseIn(wholeText, word) ||
        writtenAsLetterAndWordIn(wholeText, word) ||
        writtenAsCamelNameIn(wholeText, word) ||
        caseVariantsIn(wholeText, word).some(explainedAsWritten));
    explained.set(word, known);
    return known;
  };
};

/**
 * 説明のない略語が上限に届かなくても、この文書が自分で上限の数だけ略語を展開しているなら、展開しなかった 1 つも指す。
 * 書き手が展開する文書では、展開の抜けは抜けとして読める。名前の一部の略語（SRI International）は、そのときも指さない。
 */
export const undefinedAcronym: Detector = (doc, options): Finding[] => {
  const body = halfWidth(bodyOf(doc));
  // HTTP のメソッド名（GET）と SQL のキーワード（VIEW）は略語ではなく、税の名前（VAT、GST）は読み手が名前として知るので、通じる略語と同じく展開を求めない。
  // 並べた名前（JAXA）も、繋いだ略語（JAXA-ISAS）の片割れとして説明済みに数える。
  // 文書が自分で知らせた語（select を書いた文書の SELECT、リンクで引いた講演の場 [Jane Roe, FOSDEM 2024](…)、略語の一覧に挙げた CCTV）も同じ。
  const common = new Set([...(options.lexicon ?? []).map((entry) => entry.pattern), ...knownWordsOf(doc), ...(doc.names ?? []), ...citedSeriesOf(doc, body)]);
  const expandedAt = expandedAtOf(doc);
  const stated = statedAcronyms(doc.source, { statements: patternsOf(doc, "definition-statement"), markers: patternsOf(doc, "definition-marker") });
  // 一覧の語のすぐ下でその語を名指すリンク（- GPL / [GNU General Public License …](…)）と、略語を話題にして書き出した段落
  // （the abbreviation DOB … date of birth、This abbreviation means small and medium-sized enterprises. Use SME …）も、略語の説明と読む。
  const spelled = spelledOutAcronyms(paragraphPassages(doc.sentences, doc.paragraphs), patternsOf(doc, "abbreviation-mention"));
  // 略語のすぐ後ろのダッシュで挟んだ同格（the VIX—a measure of …—）、同じ文か段落の前に書いた名前（Small Business Administration … SBA、Social Security number … SSN）、
  // 2 つ以上の番号で引く続き物の名前（BCP 78、BCP 14）も、略語の説明と読む。
  // 文献一覧の見出し語（[UNIX]    The Open Group, "The Single UNIX Specification"）と、見出しに番号で立てた書簡の続き物（### SR 26-8: …）も。
  // 入れ子の箇条書きで、親の項目が書き出した名前（- No product owner: の下の - Unavailable PO）も。
  // 長い略語を括弧に入れて書き出した名前の頭の略語（XSL Transformations (XSLT) の XSL）も。
  // 引用した語の短い形として、同じ文が引用して付けた札（"SHOULD" … "SHLD-X"）も。
  const headings = doc.sections.map((section) => halfWidth(section.heading));
  const counted = countedHitsOf(doc);
  // ファイルの種類の名前としてだけ書いた大文字（the MAP files、MAPファイル）も、展開を待つ略語ではない。
  const entries = new Set([
    ...fileTypeNames(counted.map(fileUseOf), patternsOf(doc, "file-noun")),
    ...termEntryAcronyms(doc.source, patternsOf(doc, "cross-reference-lead")),
    ...parentItemAcronyms(doc.source),
    ...nameHeadAcronyms(body),
    ...shortNameAcronyms(body),
    ...bracketFormAcronyms(body),
    ...stated,
    ...linkedListTerms(doc.source),
    ...layoutAcronyms(doc.source),
    ...spelled,
    ...explainedInText(body, doc.sentences, doc.paragraphs),
    ...referenceEntryLabels(doc.source),
    ...headingSeries(headings),
    ...quotedWordLabels(doc.sentences.map((sentence) => sentence.text)),
  ]);
  // 見出しが略語の名前を書き出していれば（## Federal Open Market Committee の下の FOMC、節の中で使う ### Real Time Information and RTI の下の RTI）、説明済み。
  const spelledInHeading = headingsSpellingOut(headings, doc.sections, patternsOf(doc, "heading-phrase-joiner"));
  const explainedAsWritten = (word: string): boolean =>
    common.has(word) ||
    entries.has(word) ||
    spelledInHeading(word) ||
    isExpanded(body, word, expandedAt) ||
    headings.some((heading) => expandsInHeading(heading, word, expandedAt));
  // 大文字の違うだけの書き方（TCoP と TCOP）は同じ略語と読む。どちらかで説明してあれば説明済み。
  // 文の中で頭だけ大文字の語に書いた名前（a hotel / Airbnb）を大文字で書いた AIRBNB と、文の中で小文字で書いた語（on-call）を大文字で書いた ON-CALL は、語を大きく書いただけで略語ではない。
  const wholeText = [body, ...headings].join("\n");
  const explainedAlone = explainedAloneOf(wholeText, explainedAsWritten);
  const hits = outsideSpans(
    counted,
    unreportedAcronymSpans(doc.source, doc.sentences, doc.links, (id) => patternsOf(doc, id)),
  );
  const acronyms = [...firstHits(hits).keys()];
  const unexplained = unexplainedOf(acronyms, explainedAlone, new Set(patternsOf(doc, "capital-prefix")));
  const quoted = [...firstHits(counted).keys()].filter((acronym) => !acronyms.includes(acronym) && !isExplained(acronym, explainedAlone)).length;
  // 定義の一覧（"SOW" means …）で定義する書き手も、略語を展開する書き手と数える。
  const definedByWriter = (acronym: string): boolean => [body, ...headings].some((text) => isBracketed(text, acronym)) || stated.has(acronym);
  const writerSpellsOut = acronyms.filter((acronym) => !common.has(acronym) && explainedAlone(acronym) && definedByWriter(acronym)).length >= options.limit;
  // 日付を読むには文書の木を作る。上限に届かない文書では作らない。
  if (unexplained.size + quoted < options.limit && !writerSpellsOut) return [];
  const bare = [...firstHits(outsideSpans(hits, dateSpans(doc)))].filter(([acronym]) => unexplained.has(acronym));
  const met = bare.length + quoted;
  if (met >= options.limit) return bare.map(([acronym, hit]) => acronymFinding(acronym, hit, met, options.limit));
  if (!writerSpellsOut) return [];
  const alone = bare.filter(isReportedAlone(namesWrittenOut(doc.sentences.map((sentence) => sentence.text)), headings));
  return alone.map(([acronym, hit]) => acronymFinding(acronym, hit, alone.length, options.limit));
};

/** 二つ重ねて一本に組むダッシュ（——、――）。重ねた二つ目からは、同じ一本の続き。 */
const DOUBLED_DASH = /[—―]/u;
const continuesDash = (source: string, offset: number): boolean => DOUBLED_DASH.test(source[offset] ?? "") && DOUBLED_DASH.test(source[offset - 1] ?? "");

/** 重ねたダッシュの最後の字の位置。段落の終わりで箇条を導くかは、そこから後ろで見る。 */
const dashEnd = (source: string, offset: number): number => (continuesDash(source, offset + 1) ? dashEnd(source, offset + 1) : offset);

/**
 * ダッシュの多用。英語では正当な用法が多いが、2026 年時点で最も知られた生成文のシグナルでもある。
 * 日本語の組版ではそもそも扱いが難しい。どちらが正しいかは severity の言語別指定で分ける。spec §12.4。
 */
export const dashDensity: Detector = (doc, options): Finding[] => {
  const hits = findIn(doc, DASH).filter(
    (hit) => !continuesDash(doc.source, hit.offset) && !introducesList(doc.source, dashEnd(doc.source, hit.offset)) && !opensLine(doc.source, hit.offset),
  );
  const first = hits[0];
  const rate = density(doc, hits.length);
  if (wordsOf(doc) < MIN_DOCUMENT_LENGTH[doc.lengthUnit] || first === undefined || rate <= options.limit) return [];
  return [
    {
      rule: "no-em-dash",
      severity: "info",
      line: 0,
      column: 0,
      quote: first.sentence.text.trim(),
      values: { count: hits.length, density: rate, limit: options.limit, offset: first.offset },
    },
  ];
};
