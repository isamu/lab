import { ROMAN_NUMERAL, romanRangeOf } from "./roman-numeral.ts";
import { citationKeySpans } from "./citation-key.ts";
import { dottedNameSpans } from "./dotted-name.ts";
import { capitalJoinedNameSpans, letterJoinedNameSpans, wordJoinedCapitalSpans } from "./letter-joined-name.ts";
import { loneNumeralSpans, nameNumeralSpans } from "./name-numeral.ts";
import { placeholderSpans } from "./placeholder.ts";
import { numeralWordSpans } from "./numeral-word.ts";
import { seriesLabelSpans } from "./series-label.ts";
import { dottedLegalFormSpans, nameSpansOf, oneOf, postalAddressSpans } from "./acronym-name.ts";
import { placedStateSpans } from "./state-code-place.ts";
import { grammarSpans } from "./abnf-grammar.ts";
import { outlineLabelSpans } from "./outline-label.ts";
import { referenceListSpans } from "../reference-lists.ts";
import { linkTitleSpans } from "./acronym-link.ts";
import { citationNoteSpans } from "./citation-note.ts";
import { documentCitationSpans } from "./case-citation.ts";
import { referenceEntrySpans } from "./reference-entry.ts";
import { referenceLineSpans, catalogueNumberSpans } from "./reference-line.ts";
import { chatLogSpans } from "./chat-log-line.ts";
import { quotedLabelSpans } from "./quoted-label.ts";
import { eventTitleSpans } from "./event-title-item.ts";
import { priceListSpans } from "./price-list.ts";
import { codePrefixSpans } from "./code-prefix.ts";
import { quotedCodeListSpans } from "./quoted-code-list.ts";
import { spacedNameSpans } from "./spaced-name.ts";
import { pronunciationSpans } from "./pronunciation.ts";
import { fixedShapeSpans } from "./acronym-fixed-shape.ts";
import { definedNameSpans } from "./acronym-defined-name.ts";
import { compassPointSpans, streetDirectionSpans, streetEndDirectionSpans } from "./compass-point.ts";
import { titleJoinerLineSpans } from "./title-joiner-line.ts";
import { addressDepartmentSpans } from "./address-department.ts";
import { pairedCompoundSpans } from "./acronym-paired-compound.ts";
import { bondGroupSpans } from "./bond-group.ts";

/**
 * 大文字の語が略語ではなく、決まった書き方の一部として読める所（3:30 PM、1pm ET、USD 1,000、Kansas City, MO 64108、Fort Lauderdale FL 33304）。
 * どれも閉じた集合で、しかも隣の数字（州は地名でもよい）があるときだけ認める。PM（project manager）、CT、CA（certificate authority）は
 * その隣でなければ略語のまま数える。語は言語パッケージの語彙表から読み、書き方の組み立てだけをここに置く。
 */

type Span = { readonly start: number; readonly end: number };

/** 言語パッケージの語彙表から読む、数字の隣でだけ略語から外す語と、単独で強調として書かれる語。字面どおりに照らす。 */
export type NotationWords = {
  readonly meridiem: readonly string[];
  readonly timeZones: readonly string[];
  readonly currencies: readonly string[];
  readonly usStates: readonly string[];
  readonly emphasis: readonly string[];
  /** 番号を後ろに書く、文書の区切りの名前（Part、Section、Title）。 */
  readonly divisions: readonly string[];
  /** 番号を後ろに書く、点の付いた略した名前（Vol.、No.、FIG.）。 */
  readonly abbreviatedLabels: readonly string[];
  /** 速記録が大文字で書く発言者の姓の前に置く敬称（Mr.、Mrs.、Madam）。 */
  readonly honorifics: readonly string[];
  /** 大文字で書く姓の前に置く肩書き（Prime Minister、Governor）。後ろに略語も来る（the President NASA memo）ので、名前の形を求める。 */
  readonly titles: readonly string[];
  /** 日付・時刻の数字の後ろに書く単位（年、月、日、時、分）。その前の同じ大文字の繰り返し（YY年）は書式の置き場所。 */
  readonly dateTimeUnits: readonly string[];
  /** ショートメッセージでキーワードを送る動詞（text GNPCGS to 333111 の text）。 */
  readonly textMessageVerbs?: readonly string[];
  /** 行の頭に大文字で書く接続詞（OR, Skip to …）。略語でもある語（OR は Oregon）なので、行の頭で読点と名前の形か行の終わりが続くときだけ。 */
  readonly openingConjunctions?: readonly string[];
  /** 電話番号の前に置く語（TEL、FAX）。大文字で書いた形だけを、番号のすぐ前でだけ外す。 */
  readonly phoneLabels?: readonly string[];
  /** 登記や届出の番号の前に置く札（ACN、EIN）。番号のすぐ前でだけ外す。 */
  readonly registryLabels?: readonly string[];
  /** 発音を書き添える語（pronounced）。すぐ後ろの綴り直し（ACK-kis）の大文字は強く読む音節の印。 */
  readonly pronunciationMarkers?: readonly string[];
  /** 私書箱の番号の前に置く札（POB 533）。番号のすぐ前でだけ外す。 */
  readonly postBoxLabels?: readonly string[];
  /** 特許の番号の前に置く特許庁の符号（EP 63,879）。5 桁以上の番号のすぐ前でだけ外す。 */
  readonly patentOffices?: readonly string[];
  /** 大文字の前に - で繋ぐ接頭辞（Non-GAAP）。名前を作らないので、繋いだ大文字は略語のまま。 */
  readonly capitalPrefixes?: readonly string[];
};

/** 分と、続けてよい秒と秒の端数（4:05:09.250 PM）。 */
const MINUTES = String.raw`:[0-5]\d(?::[0-5]\d(?:\.\d+)?)?`;
const CLOCK_12 = String.raw`(?<![\d:.])(?:1[0-2]|0?[1-9])(?:${MINUTES})?`;
const CLOCK_24 = String.raw`(?<![\d:.])(?:[01]?\d|2[0-3])${MINUTES}`;
/** 時間帯の前の午前・午後は書き方を問わない（pm、p.m.、P.M.、PM）。 */
const ANY_MERIDIEM = String.raw`[AaPp]\.?[Mm]\.?`;
/** 桁区切りは 3 桁ずつ揃っているときだけ金額と読む。「item 1, USD」の 1, は金額ではない。 */
const AMOUNT = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;

/**
 * 区切りの名前や略した名前のすぐ後ろの番号（Part II、Section VIII、TITLE IV、Vol. XLIII、FIG. 3、FIGS. 1A-1C）。名前は語彙表の
 * 書き方か、全部大文字。ローマ数字は範囲（Part II-IV）も番号。CD や CI のようにローマ数字としても読める略語は、この位置で
 * なければ略語のまま数える。
 */
const divisionOf = (words: readonly string[]): string => oneOf(words.flatMap((word) => [word, word.toUpperCase()]));

/** 図や表の番号は短い（FIG. 3、TABLE 12、FIG. 1A）。長い数（FIG. 12345）の前の大文字は略語のまま数える。 */
const SHORT_NUMBER = String.raw`\d{1,3}[A-Za-z]?`;
const NUMBER_END = String.raw`(?![\p{L}\p{N}_&])`;

const numberedPatterns = (words: NotationWords): readonly RegExp[] => {
  const label = String.raw`(?<![\p{L}\p{N}_])${divisionOf([...words.divisions, ...words.abbreviatedLabels])}\s+`;
  return [new RegExp(`${label}${romanRangeOf(ROMAN_NUMERAL)}${NUMBER_END}`, "gu"), new RegExp(`${label}${SHORT_NUMBER}${NUMBER_END}`, "gu")];
};

/** 敬称のすぐ後ろの大文字の姓（Mr. HAWLEY、Dr. O'NEIL）。速記録は発言者をこう書き、略語ではない。 */
const SURNAME_IN_CAPITALS = String.raw`[A-Z]+(?:['’-][A-Z]+)*(?![\p{L}\p{N}_])`;

/**
 * 文頭か行頭の、点で終わる敬称の大文字の書き方と大文字の名前（判決の MR. JUSTICE REHNQUIST took no part …、MR. CHIEF JUSTICE BURGER）。文の途中の MR.（the MR.
 * HAWLEY file）と点の無い DR（disaster recovery）は略語でもあるので、頭に立つ点の付いた形だけ。
 */
const capitalHonorific = (words: readonly string[]): RegExp =>
  new RegExp(
    String.raw`(?<=(?:^|\n)[ \t]*)${oneOf(words.filter((word) => word.endsWith(".")).map((word) => word.toUpperCase()))}(?:\s+${SURNAME_IN_CAPITALS}){1,3}`,
    "gu",
  );

/**
 * 肩書きの後ろの大文字の語が姓と読めるのは、名前の形のときだけ。行頭の発言者の印（Senator HAWLEY.、Chairman JORDAN:）か、
 * 日本政府の英文が「姓 名」の順に書くローマ字の名前（Prime Minister ABE Shinzo）。the President NASA memo と
 * The Secretary GDPR: Article 5 の略語は数える。
 */
const GIVEN_NAME_AFTER = String.raw`(?=\s+\p{Lu}\p{Ll}+(?![\p{L}\p{N}_]))`;
const titledName = (titles: string): readonly RegExp[] => [
  new RegExp(String.raw`(?<=(?:^|\n)[ \t]*)${titles}\s+${SURNAME_IN_CAPITALS}(?=[.:])`, "gu"),
  new RegExp(String.raw`(?<![\p{L}\p{N}_])${titles}\s+${SURNAME_IN_CAPITALS}${GIVEN_NAME_AFTER}`, "gu"),
];

/**
 * 郵便番号の無い所在地（Chicago, IL、Charleston, SC and…、Washington, DC: Association…）。頭が大文字の地名と読点の後ろで、
 * 文や行の終わり・区切り・小文字の語が続くときだけ州と読む。数字や大文字の語が続くもの（Berkeley, CA 947、Sales, PA Team）は外さない。
 */
const placeAndState = (states: string): RegExp =>
  new RegExp(String.raw`(?<=\p{Lu}\p{Ll}[\p{L}'’.-]*,\s+)${states}(?=[ \t]*(?:\r?\n|$)|[,.;:)\]!?]|\s+\p{Ll})`, "gu");

/**
 * ショートメッセージで送るキーワード（texting GNPCGS to 333111）。動詞と短い番号の間の大文字は、そのまま打ち込む文字列。
 * 番号は短縮番号の桁（4 から 6 桁）で、動詞の無い「GDP to 3000」は略語のまま数える。
 */
const textMessageKeyword = (verbs: readonly string[]): RegExp =>
  new RegExp(String.raw`(?<![\p{L}\p{N}_])${oneOf(verbs)}\s+["“']?[A-Z][A-Z0-9]+["”']?\s+to\s+\d{4,6}(?!\d)`, "giu");

/**
 * 行の頭に大文字で書いた接続詞（OR, Skip to the topics …、選択肢の間に一行で置いた OR）。読点の後ろに頭だけ大文字の語が続くか、
 * その行がそこで終わるときだけ。州の並び（OR, WA and ID）や文の途中の OR（the OR staff）は略語のまま数える。
 */
const openingConjunction = (words: readonly string[]): RegExp =>
  new RegExp(String.raw`(?<=(?:^|\n)[ \t]*)${oneOf(words)}(?=,[ \t]+\p{Lu}\p{Ll}|[ \t]*(?:\r?\n|$))`, "gu");

/** メールアドレス（OASH-RFI@hhs.gov）。@ の前の大文字は宛先の名前で、略語ではない。 */
const EMAIL_ADDRESS = /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;

/** SNS のアカウント名（follow us at @USGSA）。@ のすぐ後ろの大文字はアカウントの綴りで、略語ではない。 */
const SOCIAL_HANDLE = /(?<![\p{L}\p{N}_.%+-])[@＠]\w+/gu;

/** 『』で囲んだ大文字だけの名前（中期計画『SHIFT』）。日本語の文が計画や作品の名前に付ける括弧で、中身は名前。 */
const HOOKED_NAME = /『[A-Z][A-Z0-9&.・ -]*』/gu;

/** 電話番号の桁。全角の数字と区切り、雛形の伏せ字（03-〇〇〇〇-〇〇〇〇）も数える。 */
const PHONE_DIGIT = String.raw`[\d０-９〇○]`;
const PHONE_CHARACTER = String.raw`[\d０-９〇○()（）+＋\-‐－ー.\s]`;
const MIN_PHONE_DIGITS = 7;
const DIGIT = new RegExp(PHONE_DIGIT, "gu");

/**
 * 番号の前の大文字の札（TEL  03-3222-1061、FAX: (202) 555-0100、ACN 106 702 416）。札は語彙表 phone-label と registry-label の語を
 * 大文字にした形で、すぐ後ろに 7 桁以上の番号が続くときだけ外す。番号の無い TEL や ACN（the FAX machine）は略語のまま数える。
 */
const labelledNumberSpans = (labels: readonly string[]): ((text: string) => Span[]) => {
  const capitals = [...new Set(labels.filter((label) => /^[A-Za-z]{2,6}$/u.test(label)).map((label) => label.toUpperCase()))];
  if (capitals.length === 0) return () => [];
  const pattern = new RegExp(
    String.raw`(?<![\p{L}\p{N}_])${oneOf(capitals)}[ \t]*[.:：]?[ \t\u3000]*(?<number>[(（+＋]?${PHONE_DIGIT}${PHONE_CHARACTER}*${PHONE_DIGIT})`,
    "gu",
  );
  return (text) =>
    [...text.matchAll(pattern)]
      .filter((match) => ((match.groups?.["number"] ?? "").match(DIGIT) ?? []).length >= MIN_PHONE_DIGITS)
      .map((match) => ({ start: match.index, end: match.index + match[0].length }));
};

/**
 * 私書箱の番号の前の大文字の札（POB 533、PMB 12）。私書箱の番号は短いので桁の数は問わない。番号の無い POB（place of birth）は略語のまま数える。
 */
const postBoxSpans = (labels: readonly string[]): ((text: string) => Span[]) => {
  if (labels.length === 0) return () => [];
  const pattern = new RegExp(String.raw`(?<![\p{L}\p{N}_])${oneOf(labels)}\.?[ \t]*\d+(?![\p{L}\p{N}_])`, "gu");
  return (text) => [...text.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
};

/**
 * 特許の番号の書き方（63,879、90/01234、0 063 879、2011056072）。短い番号（EP 12、GB 1,234）の前の符号は略語のまま数える。
 * 区切りの無い数字は 6 桁から。5 桁は郵便番号（Sacramento, CA 95814）と同じ形で、州の符号と重なる。
 */
const PATENT_NUMBER = String.raw`\d{1,3}(?:,\d{3})+|\d{2,4}/\d{4,}|\d(?: \d{3})+|\d{6,}`;
const MIN_PATENT_DIGITS = 5;

/** 特許庁の符号と番号（as described in EP 63,879、WO 90/01234）。番号の無い EP（the EP team）は略語のまま数える。 */
const patentNumberSpans = (offices: readonly string[]): ((text: string) => Span[]) => {
  if (offices.length === 0) return () => [];
  const pattern = new RegExp(String.raw`(?<![\p{L}\p{N}_])${oneOf(offices)}[ \t-]?(?<number>${PATENT_NUMBER})${NUMBER_END}`, "gu");
  return (text) =>
    [...text.matchAll(pattern)]
      .filter((match) => ((match.groups?.["number"] ?? "").match(/\d/gu) ?? []).length >= MIN_PATENT_DIGITS)
      .map((match) => ({ start: match.index, end: match.index + match[0].length }));
};

// 強調の記号は空白に置き換えてある（**3:30** PM）ので、部品の間の空白は数を問わない。
const patternsOf = (words: NotationWords): readonly RegExp[] => [
  new RegExp(String.raw`${CLOCK_12}\s*${oneOf(words.meridiem)}`, "gu"),
  new RegExp(String.raw`(?:${CLOCK_24}|${CLOCK_12}\s*${ANY_MERIDIEM})\s*${oneOf(words.timeZones)}`, "gu"),
  new RegExp(String.raw`${oneOf(words.currencies)}\s*[$€£¥]?${AMOUNT}`, "gu"),
  new RegExp(String.raw`(?<![\w.,])${AMOUNT}\s*${oneOf(words.currencies)}`, "gu"),
  new RegExp(String.raw`(?:,\s+|(?<=(?<!\p{L})\p{Lu}\p{Ll}+)\s+)${oneOf(words.usStates)}\s+\d{5}(?:-\d{4})?(?!\d)`, "gu"),
  placeAndState(oneOf(words.usStates)),
  new RegExp(oneOf(words.emphasis), "gu"),
  ...numberedPatterns(words),
  new RegExp(String.raw`(?<![\p{L}\p{N}_])${oneOf(words.honorifics)}\s+${SURNAME_IN_CAPITALS}`, "gu"),
  capitalHonorific(words.honorifics),
  ...titledName(oneOf(words.titles)),
  textMessageKeyword(words.textMessageVerbs ?? []),
  openingConjunction(words.openingConjunctions ?? []),
  EMAIL_ADDRESS,
  SOCIAL_HANDLE,
  HOOKED_NAME,
];

export type NotAcronymSpans = (text: string) => Span[];

/**
 * 文の中で、略語として数えない大文字を含む範囲。語彙表から一度だけ組み立てて、文ごとに呼ぶ。
 * 略語は範囲にまるごと入るときだけ外れるので、語の境目は見なくてよい（NOTE の中の NOT）。
 */
export const notAcronymSpansOf = (words: NotationWords): NotAcronymSpans => {
  const patterns = patternsOf(words);
  const numberLabels = labelledNumberSpans([...(words.phoneLabels ?? []), ...(words.registryLabels ?? [])]);
  const postBoxes = postBoxSpans(words.postBoxLabels ?? []);
  const patentNumbers = patentNumberSpans(words.patentOffices ?? []);
  return (text) => [
    ...numberLabels(text),
    ...postBoxes(text),
    ...patentNumbers(text),
    ...patterns.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }))),
    ...citationKeySpans(text),
    ...dottedNameSpans(text),
    ...letterJoinedNameSpans(text),
    ...capitalJoinedNameSpans(text),
    ...wordJoinedCapitalSpans(text, words.capitalPrefixes ?? []),
    ...nameNumeralSpans(text),
    ...loneNumeralSpans(text),
    ...seriesLabelSpans(text),
    ...placeholderSpans(text, words.dateTimeUnits),
    ...numeralWordSpans(text),
    ...pronunciationSpans(text, words.pronunciationMarkers ?? []),
  ];
};

/**
 * 略語として数えない範囲（書き方の範囲と、名前の中の範囲）を、言語パッケージの語彙表から組み立てる。wordsOf は語彙表の id から語を返す。
 */
export const lexiconNotationOf = (wordsOf: (id: string) => string[]): NotAcronymSpans => {
  const notation = notAcronymSpansOf({
    meridiem: wordsOf("meridiem"),
    timeZones: wordsOf("time-zone"),
    currencies: wordsOf("currency-code"),
    usStates: wordsOf("us-state-code"),
    emphasis: wordsOf("emphasis-word"),
    divisions: wordsOf("numbered-division"),
    abbreviatedLabels: wordsOf("abbreviated-label"),
    honorifics: wordsOf("honorific"),
    titles: wordsOf("name-title"),
    dateTimeUnits: wordsOf("date-time-unit"),
    textMessageVerbs: wordsOf("text-message-verb"),
    openingConjunctions: wordsOf("opening-conjunction"),
    phoneLabels: wordsOf("phone-label"),
    registryLabels: wordsOf("registry-label"),
    pronunciationMarkers: wordsOf("pronunciation-marker"),
    postBoxLabels: wordsOf("post-box-label"),
    patentOffices: wordsOf("patent-office"),
    capitalPrefixes: wordsOf("capital-prefix"),
  });
  const names = nameSpansOf({
    legalForms: wordsOf("legal-form"),
    companyForms: wordsOf("company-form"),
    determiners: wordsOf("name-determiner"),
    citationSeries: wordsOf("citation-series"),
    carriers: wordsOf("carrier-name"),
    namePrefixes: wordsOf("name-prefix"),
    streetSuffixes: wordsOf("street-suffix"),
    capitalPhrases: wordsOf("capital-phrase"),
    productNames: wordsOf("product-name"),
  });
  return (text) => [...notation(text), ...names(text)];
};

/**
 * 午前・午後の点の後ろで文が切れた時刻と時間帯（between 8 a.m. and 8 p.m. ET, Monday …）。文分けは p.m. の点で文を切るので、
 * 時間帯は次の文の頭に来る。文の中で見る組み立てと同じものを、文書の上で見る。強調の記号（**8 p.m.** ET）も挟んでよい。
 */
const clockZoneSpans = (source: string, timeZones: readonly string[]): Span[] => {
  if (timeZones.length === 0) return [];
  const pattern = new RegExp(String.raw`${CLOCK_12}\s*${ANY_MERIDIEM}[\s*_]*${oneOf(timeZones)}(?![\p{L}\p{N}_&])`, "gu");
  return [...source.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
};

/** コードに打ち込む名前として読む大文字の長さの上限。略語として数える長さと同じ。 */
const CODE_NAME_LETTERS = 6;

/** 文書全体で読む、略語として数えない範囲。文献一覧の誌名や会議名、番号の付いた区切りの見出し、ABNF の文法、文に切れ目の入る所在地（Rd. NE）、値段表の品名、環境変数やコマンドの名前（環境変数PGDATA、VACUUMコマンド）、
 * 文書が一語でも書く名前を空けて書いたときの頭の大文字（JSConf と書く文書の JS Conf）、郵便番号の行のすぐ上の部署の符号（HW QR 3）、大文字の題を行に分けたときの一行だけの小さな語（CHARTER / OF / …）、段落が対で書く 2 つの略語を - で繋いだ形（DNA or RNA と DNA-RNA）、結合の印の後ろに元素記号で書いた基（--CHO group）。 */
export const sourceNotAcronymSpans = (source: string, wordsOf: (id: string) => string[]): Span[] => [
  ...postalAddressSpans(source, wordsOf("street-suffix"), wordsOf("us-state-code")),
  ...placedStateSpans(source, wordsOf("us-state-code"), wordsOf("place-preposition")),
  ...referenceListSpans(source, wordsOf("reference-list-heading")),
  ...outlineLabelSpans(source, wordsOf("numbered-division")),
  ...grammarSpans(source),
  ...clockZoneSpans(source, wordsOf("time-zone")),
  ...priceListSpans(source),
  ...spacedNameSpans(source),
  ...codePrefixSpans(source, wordsOf("code-name-phrase"), CODE_NAME_LETTERS),
  ...compassPointSpans(source, wordsOf("compass-point")),
  ...streetDirectionSpans(source, wordsOf("compass-point"), wordsOf("us-state-code")),
  ...streetEndDirectionSpans(source, wordsOf("compass-point")),
  ...titleJoinerLineSpans(source, wordsOf("name-joiner")),
  ...addressDepartmentSpans(source),
  ...pairedCompoundSpans(source, wordsOf("enumeration-joiner")),
  ...bondGroupSpans(source, wordsOf("chemical-group-noun")),
  ...dottedLegalFormSpans(source, wordsOf("legal-form")),
];

/**
 * 数には入れるが指さない略語の範囲。リンク先の題名、文献を引いて始まる注、判例の引用の当事者・裁判所・事件番号、
 * 角括弧の見出しで始まる文献の項目（[FETCH]    WHATWG, "Fetch"）、貼り付けたチャットの発言（<jinxer-wm> FIRING: …）、
 * 書式の部品の名前の前に括弧で引いた表示（the “VOID” box）、過去の講演や催しの一覧の題名（- 「…の改善」、- …の進め方～（2014/1/9））、
 * 番号の頭に付く文字（starts with XI）は、書き手が直せない。
 */
export const unreportedAcronymSpans = (
  source: string,
  sentences: readonly { readonly text: string; readonly span: Span }[],
  links: readonly Span[],
  wordsOf: (id: string) => string[],
): Span[] => [
  ...linkTitleSpans(source, links),
  ...citationNoteSpans(source, sentences, wordsOf("citation-author-joiner")),
  ...documentCitationSpans(sentences, source, wordsOf("case-party-joiner")),
  ...referenceEntrySpans(source),
  ...referenceLineSpans(source, wordsOf("reference-list-heading")),
  ...catalogueNumberSpans(source),
  ...chatLogSpans(source),
  ...quotedLabelSpans(source, wordsOf("control-noun")),
  ...fixedShapeSpans(source, {
    instruments: wordsOf("numbered-instrument"),
    letteredLabels: wordsOf("lettered-label"),
    eras: wordsOf("era"),
    operators: wordsOf("search-operator"),
    legalForms: wordsOf("legal-form"),
  }),
  ...definedNameSpans(source, wordsOf("definition-statement")),
  ...eventTitleSpans(source, wordsOf("talk-kind")),
  ...codePrefixSpans(source, wordsOf("code-prefix-phrase")),
  ...quotedCodeListSpans(source, wordsOf("code-name-joiner")),
];
