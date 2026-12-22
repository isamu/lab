import type { Detector, Finding, ProseDocument } from "../plugin.ts";
import { spellsAcronym } from "./acronym-capitals.ts";
import { cuedNamesIn, mentionsIn, nameVariants, suffixedNamesIn, type NameMention, type VariantChars } from "../name-variants.ts";
import { withKnownNeighbours } from "../name-neighbours.ts";
import type { SpellingInput } from "../name-spelling-chars.ts";
import { lookalikeSlipsIn, type LookalikeChars } from "../name-lookalike-chars.ts";
import { givenNameReadingOf, readingOfWords, type CharReadings } from "../name-char-reading.ts";
import { nameCueAt, type NameCues } from "../name-cue.ts";
import { quoteAt } from "./structure-tree.ts";
import { companyMentionsIn, companyVariants, type CompanyForm, type CompanyMention, type IsProper, type PredicateEnds } from "../company-names.ts";
import { kanaSpelledCompanies, type ReadWord } from "../company-kana-spelling.ts";
import type { SpanReading } from "../company-name-reading.ts";
import { tokenSpanReading } from "../token-span-reading.ts";
import { wordsCovering } from "../token-words-covering.ts";
import { proseAndTablesOf } from "../table-text.ts";
import { tableBodyCells } from "../facts/table-facts.ts";
import { cellNamesIn, cellNameVariants, proseNamesOf } from "../table-names.ts";
import { placeMentionsIn, placeVariants, type PlaceChars, type PlaceReader, type PlaceWord } from "../place-names.ts";
import { productMentionsIn, productVariants, type ProductForm } from "../product-names.ts";
import type { Sentence, Span, TableCell, Token } from "../plugin.ts";
import { isLineBlock, tokensByLine } from "../name-line-block.ts";
import { proseWithCells } from "../table-cells.ts";
import { modelCodeFindings } from "./name-variant-model-codes.ts";
import { fullNameGaps, joinFullNames, spacedOnly } from "../person-full-name.ts";
import { spacedPersonNamesIn } from "../spaced-person-name.ts";
import { isOrdinaryToken, withOrdinaryWords } from "../name-ordinary-word.ts";
import { isInPersonField } from "../person-field.ts";
import { labelledSpans, orderNamesOf, quotedSpans, stemOf, titleCaseSpans, wordOrderVariants, type OrderWord } from "../name-word-order.ts";
import { isGroupPairOf, notDefinedTerms, outsideCapitals, sentenceIndexOf, withGivenNames } from "./name-variant-apart.ts";
import { isDictionaryPair } from "../name-word-form.ts";
import { spellerOf } from "./unknown-word.ts";
import { notAnotherAuthorIn } from "./name-variant-reference-list.ts";
import { isExplainedInPlace } from "./name-variant-in-place.ts";
import { titleFindingsOf, twoThingsIn } from "./name-variant-two-things.ts";
import { placeUnitFindingsOf } from "./name-variant-place-unit.ts";
import { properEndingFindingsOf } from "./name-variant-proper-ending.ts";
import { lowercaseNameFindingsOf } from "./name-variant-lowercase-name.ts";
import { linkLabelFindingsOf } from "./name-variant-link-labels.ts";
import { isSetInCapitals } from "../name-variant-shapes.ts";
import { wordUseOf } from "../name-word-use.ts";

// 人の名前と読ませる敬称（様、さん）は語彙表 person-suffix、人を指す前置き（担当の）は person-lead、名前のすぐ後ろに来る語
// （です、まで）は name-particle、字体の違う同じ字（斎・斉・齋）は name-variant-char が組（group）ごとに言う。

const variantCharsOf = (doc: ProseDocument): VariantChars =>
  new Map((doc.lexicons["name-variant-char"] ?? []).flatMap((entry): [string, string][] => (entry.group === undefined ? [] : [[entry.pattern, entry.group]])));

/** 解析器が読めない名前の字（汰）の読みは、語彙表 name-char-reading が組（group）に言う。 */
const charReadingsOf = (doc: ProseDocument): CharReadings =>
  new Map((doc.lexicons["name-char-reading"] ?? []).flatMap((entry): [string, string][] => (entry.group === undefined ? [] : [[entry.pattern, entry.group]])));

/**
 * 名の中での字の読み（建太 の 建 を ケン）は、語彙表 given-name-char-reading が組（group）に言う。解析器が読めない字の読み
 * （name-char-reading）も名の中で同じに読む。
 */
const givenCharReadingsOf = (doc: ProseDocument, chars: CharReadings): CharReadings =>
  new Map([
    ...chars,
    ...(doc.lexicons["given-name-char-reading"] ?? []).flatMap((entry): [string, string][] =>
      entry.group === undefined ? [] : [[entry.pattern, entry.group]],
    ),
  ]);

const patternsOf = (doc: ProseDocument, id: string): string[] => (doc.lexicons[id] ?? []).map((entry) => entry.pattern);

/** 会社の形の語（株式会社、Inc）は語彙表 company-form が、同じ形の組（group）と名前のどちら側に立つか（position）とともに言う。 */
const companyFormsOf = (doc: ProseDocument): CompanyForm[] =>
  (doc.lexicons["company-form"] ?? []).map((entry) => ({ pattern: entry.pattern, group: entry.group ?? entry.pattern, position: entry.position }));

/** カタカナか英字の名前のすぐ後ろにだけ立つ形の語（社）と、その語で始まる漢字の語（社員）は、語彙表 company-form-foreign が言う。 */
const foreignFormsOf = (doc: ProseDocument): CompanyForm[] => {
  const entries = doc.lexicons["company-form-foreign"] ?? [];
  const words = entries.filter((entry) => entry.group === "word").map((entry) => entry.pattern);
  return entries
    .filter((entry) => entry.group === "form")
    .map((entry) => ({ pattern: entry.pattern, group: entry.pattern, position: "after", foreign: { words } }));
};

/** source の上の範囲に、品詞解析が固有名詞と読んだ語が掛かるか。 */
const properOf = (doc: ProseDocument): IsProper => {
  const spans = doc.sentences.flatMap((sentence) => (sentence.tokens ?? []).filter((token) => token.pos === "PROPN").map((token) => token.span));
  return (start, end) => spans.some((span) => span.start < end && start < span.end);
};

/** 場所の名前の終わりに立つ語（口、駅、Street、St.）は語彙表 place-word が、同じ語の別の書き方の組（group）とともに言う。 */
const placeWordsOf = (doc: ProseDocument): PlaceWord[] =>
  (doc.lexicons["place-word"] ?? []).map((entry) => ({ pattern: entry.pattern, group: entry.group ?? entry.pattern }));

/**
 * 場所の名前の字。方角や位置の字（東、上、新）は語彙表 place-direction、読みの同じ字（洲 と 州）は place-name-char と、字体の違う
 * 同じ字の name-variant-char が組（group）ごとに言う。
 */
const placeCharsOf = (doc: ProseDocument, chars: VariantChars): PlaceChars => ({
  directions: new Set(patternsOf(doc, "place-direction")),
  sameReading: new Map([
    ...chars,
    ...(doc.lexicons["place-name-char"] ?? []).flatMap((entry): [string, string][] => (entry.group === undefined ? [] : [[entry.pattern, entry.group]])),
  ]),
});

/** 名前の頭に立たない語の品詞（The、at、and）。 */
const FUNCTION_POS: ReadonlySet<string> = new Set(["DET", "ADP", "PRON", "CCONJ", "SCONJ", "AUX", "PART"]);

/** 表の本体の升。本文が表を覆わない文書（Markdown でない）には無い。 */
const cellsOf = (doc: ProseDocument): readonly TableCell[] => doc.tableCells?.() ?? tableBodyCells(proseAndTablesOf(doc));

/** 文の語と表の升の語を、文書の順に。 */
const tokensOf = (doc: ProseDocument): Token[] =>
  [...doc.sentences.flatMap((sentence) => sentence.tokens ?? []), ...cellsOf(doc).flatMap((cell) => cell.tokens ?? [])].toSorted(
    (left, right) => left.span.start - right.span.start,
  );

/** 場所の名前の語の数の上限。名前の読みを探す範囲。 */
const MAX_PLACE_TOKENS = 20;

/** 文書の上の範囲の読み。 */
const spanReadingOf = (doc: ProseDocument): SpanReading => tokenSpanReading(tokensOf(doc), MAX_PLACE_TOKENS);

const placeReaderOf = (doc: ProseDocument): PlaceReader => {
  const tokens = tokensOf(doc);
  const startAt = new Map(tokens.map((token, index) => [token.span.start, index]));
  const functionStarts = new Set(tokens.filter((token) => FUNCTION_POS.has(token.pos)).map((token) => token.span.start));
  return {
    properWords: (start, end) => {
      const first = startAt.get(start);
      const window = first === undefined ? [] : tokens.slice(first, first + MAX_PLACE_TOKENS);
      return window.filter((token) => token.pos === "PROPN" && token.span.start < end).map((token) => token.span);
    },
    joiners: new Set(patternsOf(doc, "place-name-joiner")),
    isFunctionWord: (start) => functionStarts.has(start),
    readingOf: tokenSpanReading(tokens, MAX_PLACE_TOKENS),
  };
};

type Reported = { readonly offset: number; readonly name: string; readonly usual: string; readonly kind: string };

const overlapsAny = (reported: readonly Reported[], offset: number, length: number): boolean =>
  reported.some((other) => other.offset < offset + length && offset < other.offset + other.name.length);

/** 会社の名前の頭のひらがなを切り分ける語は、語彙表 company-name-kana が組（particle、opener、end）ごとに言う。 */
const kanaStopsOf = (doc: ProseDocument): Parameters<typeof companyMentionsIn>[3] => {
  const entries = doc.lexicons["company-name-kana"] ?? [];
  const inGroup = (group: string): string[] => entries.filter((entry) => entry.group === group).map((entry) => entry.pattern);
  return { particles: inGroup("particle"), openers: inGroup("opener"), ends: inGroup("end") };
};

/** 品詞解析が形容詞・動詞・助動詞と読んだ語の終わり。い で終わるひらがな（ながい食品）を会社の名前の頭に入れないため。 */
const PREDICATE_POS: ReadonlySet<string> = new Set(["ADJ", "VERB", "AUX"]);
const predicateEndsOf = (doc: ProseDocument): PredicateEnds =>
  new Set(tokensOf(doc).flatMap((token) => (PREDICATE_POS.has(token.pos) ? [token.span.end] : [])));

const readWordsOf = (doc: ProseDocument): ReadWord[] =>
  tokensOf(doc).map((token) => ({ start: token.span.start, end: token.span.end, surface: token.surface, reading: token.reading }));

/** 会社の名前の現れ。大文字で書いた一節の中のものは除く。 */
const companyMentionsOf = (doc: ProseDocument, prose: string): CompanyMention[] =>
  outsideCapitals(prose, companyMentionsIn(prose, [...companyFormsOf(doc), ...foreignFormsOf(doc)], properOf(doc), kanaStopsOf(doc), predicateEndsOf(doc)));

/**
 * 会社の名前の書き分けと、名前の漢字一字をその読みのかなで書いた所（みどり野 と みどりの）。名前の見方がすでに指した所と重なる
 * ものは除く。
 */
const companyFindings = (doc: ProseDocument, prose: string, mentions: readonly CompanyMention[], reported: readonly Reported[]): Reported[] => {
  const variants = companyVariants(mentions, spanReadingOf(doc)).map(({ mention, usual, kind }) => ({
    offset: mention.offset,
    name: mention.surface,
    usual,
    kind: kind === "spelling" ? kind : `company-${kind}`,
  }));
  const kana = kanaSpelledCompanies(prose, mentions, readWordsOf(doc), kanaStopsOf(doc).particles)
    .map(({ surface, offset, usual }) => ({ offset, name: surface, usual, kind: "company-kana" }))
    .filter((found) => !overlapsAny(variants, found.offset, found.name.length));
  return [...variants, ...kana].filter(({ offset, name }) => !overlapsAny(reported, offset, name.length));
};

/** 場所の名前の書き分け。表の本体の升と文書の見出しの中の名前も読む（表の見出しの行は読まない）。人や会社の名前の見方がすでに指した所と重なるものは除く。 */
const placeFindings = (doc: ProseDocument, prose: string, reported: readonly Reported[], chars: VariantChars): Reported[] =>
  placeVariants(
    placeMentionsIn(proseWithCells(prose, [...cellsOf(doc), ...headingTextsOf(doc)]), placeWordsOf(doc), placeReaderOf(doc)),
    placeCharsOf(doc, chars),
  )
    .filter(({ mention }) => !overlapsAny(reported, mention.offset, mention.surface.length))
    .map(({ mention, usual, kind }) => ({ offset: mention.offset, name: mention.surface, usual, kind }));

/** 製品の形の語（錠、カプセル、クリーム）は語彙表 product-form が、同じ形の別の書き方の組（group）とともに言う。 */
const productFormsOf = (doc: ProseDocument): ProductForm[] =>
  (doc.lexicons["product-form"] ?? []).map((entry) => ({ pattern: entry.pattern, group: entry.group ?? entry.pattern }));

/** 見出しの文字の範囲。本文（prose）は見出しを覆う。 */
const headingTextsOf = (doc: ProseDocument): (Span & { readonly text: string })[] =>
  (doc.markup?.headings ?? []).flatMap((heading) => {
    const start = doc.source.indexOf(heading.text, heading.start);
    return start < 0 || start + heading.text.length > heading.end ? [] : [{ start, end: start + heading.text.length, text: heading.text }];
  });

/** 製品の名前の書き損じ。題や見出し（ミナモール錠 添付文書）と表の本体の升の中の名前も読む。ほかの見方がすでに指した所と重なるものは除く。 */
const productFindings = (doc: ProseDocument, prose: string, reported: readonly Reported[]): Reported[] =>
  productVariants(productMentionsIn(proseWithCells(prose, [...cellsOf(doc), ...headingTextsOf(doc)]), productFormsOf(doc)))
    .filter(({ mention }) => !overlapsAny(reported, mention.offset, mention.surface.length))
    .map(({ mention, usual, kind }) => ({ offset: mention.offset, name: mention.surface, usual, kind }));

/** 名前の中で比べる語の品詞。助詞や冠詞（の、of）は語の順に数えない。 */
const CONTENT_POS: ReadonlySet<string> = new Set(["NOUN", "PROPN", "ADJ", "NUM", "VERB"]);

/** 欄の後ろの名前を切る所: 内容語でも名前の中の小さな語（of）でもない語の頭。 */
const orderStopsOf = (doc: ProseDocument): number[] => {
  const joiners = new Set(patternsOf(doc, "name-title-joiner"));
  return tokensOf(doc)
    .filter((token) => !CONTENT_POS.has(token.pos) && !joiners.has(token.surface.toLowerCase()))
    .map((token) => token.span.start);
};

const sentenceStartsOf = (doc: ProseDocument): ReadonlySet<number> => new Set(doc.sentences.flatMap((sentence) => sentence.tokens?.[0]?.span.start ?? []));

const orderWordsOf = (doc: ProseDocument): OrderWord[] => {
  const suffixes = patternsOf(doc, "name-stem-suffix");
  return tokensOf(doc)
    .filter((token) => CONTENT_POS.has(token.pos))
    .map((token) => ({ start: token.span.start, end: token.span.end, key: stemOf(token.surface, suffixes) }));
};

/** 語彙表 name-title-joiner の、前置詞の後ろにだけ立つ冠詞（the）の組。 */
const ARTICLE = "article";

/**
 * 語の順を入れ替えて書いた同じ名前（統計学基礎 と 基礎統計学）。名前と読める所は、括弧の中（name-quote）、大文字で始まる語の並び
 * （name-title-joiner を挟んでよい）、名前を書く欄の後ろ（name-label）。大文字の語の並びどうしは、片方が表の升まるごとに
 * 書いた名前のときだけ比べる。ほかの見方がすでに指した所と重なるものは除く。
 */
const orderFindings = (doc: ProseDocument, prose: string, reported: readonly Reported[]): Reported[] => {
  const starts = sentenceStartsOf(doc);
  const joiners = doc.lexicons["name-title-joiner"] ?? [];
  const spans = [
    ...quotedSpans(prose, patternsOf(doc, "name-quote")),
    ...titleCaseSpans(
      prose,
      joiners.filter((entry) => entry.group !== ARTICLE).map((entry) => entry.pattern),
      (offset) => starts.has(offset),
      joiners.filter((entry) => entry.group === ARTICLE).map((entry) => entry.pattern),
    ),
    ...labelledSpans(prose, patternsOf(doc, "name-label")),
  ];
  const cells = new Set(tableBodyCells(proseAndTablesOf(doc)).map((cell) => cell.text.trim()));
  const names = notDefinedTerms(doc, orderNamesOf(doc.source, spans, orderWordsOf(doc), orderStopsOf(doc)));
  return wordOrderVariants(names, cells, sentenceIndexOf(doc))
    .filter(({ name }) => !overlapsAny(reported, name.offset, name.surface.length))
    .map(({ name, usual }) => ({ offset: name.offset, name: name.surface, usual, kind: "order" }));
};

/**
 * 空白を挟んだ姓と名で、敬称か肩書きが付くか、人を書く欄にあるもの（高瀬 誠部長、氏名：森川 大輔）。語は解析器の切り方のまま、
 * 読みは語の読みをつなぐ。名を名の中での字の読みで読み直した読みも持つ（givenNameReading）。解析器の語の切れ目と姓・名の端が
 * 合わないものは読まない。
 */
const spacedNameMentionsOf = (doc: ProseDocument, prose: string, charReadings: CharReadings): NameMention[] => {
  const cues = { suffixes: patternsOf(doc, "person-suffix"), titles: patternsOf(doc, "person-title"), labels: patternsOf(doc, "person-label") };
  const tokens = tokensOf(doc);
  const startAt = new Map(tokens.map((token, index) => [token.span.start, index]));
  const givenChars = givenCharReadingsOf(doc, charReadings);
  return spacedPersonNamesIn(prose, cues).flatMap(({ surname, given }): NameMention[] => {
    const surnameWords = wordsCovering(tokens, startAt, surname, MAX_PLACE_TOKENS);
    const givenWords = wordsCovering(tokens, startAt, given, MAX_PLACE_TOKENS);
    if (surnameWords === undefined || givenWords === undefined) return [];
    const words = [...surnameWords, ...givenWords];
    const surface = `${prose.slice(surname.start, surname.end)} ${prose.slice(given.start, given.end)}`;
    const surnameReading = readingOfWords(surnameWords, charReadings);
    const givenReading = givenNameReadingOf(givenWords, givenChars, charReadings);
    const givenNameReading = surnameReading === undefined || givenReading === undefined ? undefined : surnameReading + givenReading;
    const reading = readingOfWords(words, charReadings);
    return [{ surface, offset: surname.start, reading, givenNameReading, words: words.map((word) => word.surface), person: true, cue: "person" }];
  });
};

/** 文の語。短い行を 1 行に 1 つずつ並べた文（署名、住所）は行ごと。名前を次の行の語まで伸ばして読まないため。 */
const tokenRunsOf = (sentence: Sentence): readonly (readonly Token[])[] => {
  const tokens = sentence.tokens ?? [];
  return isLineBlock(sentence.text) ? tokensByLine(tokens, sentence.text, sentence.span.start) : [tokens];
};

/** 人・製品・会社の名前の現れ。解析器が固有名詞と読む語、敬称の付く名前、前後の語で名前と読める漢字。空白を挟んだ姓と名は一つ。 */
const nameMentionsOf = (doc: ProseDocument, prose: string, chars: VariantChars): NameMention[] => {
  const cues: NameCues = { leads: patternsOf(doc, "person-lead"), suffixes: patternsOf(doc, "person-suffix"), particles: patternsOf(doc, "name-particle") };
  const charReadings = charReadingsOf(doc);
  const tagged = doc.sentences.flatMap((sentence) => tokenRunsOf(sentence).flatMap((tokens) => mentionsIn(tokens, prose, cues.suffixes, charReadings)));
  const taggedOrSuffixed = [...tagged, ...suffixedNamesIn(prose, cues.suffixes, chars, tagged)];
  const cued = [...taggedOrSuffixed, ...cuedNamesIn(prose, cues, chars, taggedOrSuffixed)].map((mention): NameMention => {
    const cue = mention.cue ?? nameCueAt(prose, mention.offset, mention.surface, cues);
    return cue === undefined ? mention : { ...mention, cue };
  });
  const joined = joinFullNames(cued, fullNameGaps(tokensOf(doc), cues.suffixes));
  const spaced = spacedNameMentionsOf(doc, prose, charReadings);
  const outside = joined.filter(
    (mention) => !spaced.some((name) => name.offset < mention.offset + mention.surface.length && mention.offset < name.offset + name.surface.length),
  );
  const prefixes = patternsOf(doc, "name-capitals-prefix");
  return outsideCapitals(prose, withKnownNeighbours([...outside, ...spaced], prose))
    .filter((mention) => !isSetInCapitals(mention.surface, prefixes))
    .toSorted((left, right) => left.offset - right.offset);
};

/** 人の名前で形の似た別の字（太 と 大）は語彙表 name-lookalike-char が組（group）ごとに言う。 */
const lookalikeCharsOf = (doc: ProseDocument): LookalikeChars =>
  new Map(
    (doc.lexicons["name-lookalike-char"] ?? []).flatMap((entry): [string, string][] => (entry.group === undefined ? [] : [[entry.pattern, entry.group]])),
  );

/** 一語の名前の中で同じ音を書く字（ヶ・ケ・が）は語彙表 name-spelling-char が組（group）ごとに言う。 */
const spellingCharsOf = (doc: ProseDocument): VariantChars =>
  new Map((doc.lexicons["name-spelling-char"] ?? []).flatMap((entry): [string, string][] => (entry.group === undefined ? [] : [[entry.pattern, entry.group]])));

/** 名前の中の同じ音の字は、表の升の中の、解析器が固有名詞と読む語（物件名の升の 桜ケ丘）とも比べる。 */
const spellingInputOf = (doc: ProseDocument): SpellingInput => {
  const suffixes = patternsOf(doc, "person-suffix");
  return { chars: spellingCharsOf(doc), alsoWritten: cellsOf(doc).flatMap((cell) => mentionsIn(cell.tokens ?? [], doc.source, suffixes)) };
};

/** 表の升に書いた名前の書き分け。名前の形をした升を、本文の名前と比べる。ほかの見方がすでに指した所と重なるものは除く。 */
const tableFindings = (doc: ProseDocument, prose: string, mentions: readonly NameMention[], reported: readonly Reported[]): Reported[] =>
  cellNameVariants(cellNamesIn(cellsOf(doc), charReadingsOf(doc)), proseNamesOf(mentions, prose))
    .filter(({ name }) => !reported.some((other) => other.offset < name.offset + name.surface.length && name.offset < other.offset + other.name.length))
    .map(({ name, usual, kind }) => ({ offset: name.offset, name: name.surface, usual, kind }));

/** 日本語の人の名前の、姓と名のあいだの空白だけの違い（田中 裕子 と 田中裕子）は書き分けとして指さない。 */
const notSpacingOnly = ({ name, usual, kind }: Reported): boolean => kind !== "spelling" || !spacedOnly(name, usual);

/**
 * ふつうの語でもある一語の名前に印を付ける。敬称（Mr.）や肩書き（Senator）の後ろに書いた語は、表や見出しの中でも人の名前に使っている。
 * 人を書く欄（Customer:、語彙表 person-label）の後ろの名前の姓も同じ。
 */
const ordinaryNamesOf = (doc: ProseDocument, mentions: readonly NameMention[]): NameMention[] => {
  const ordinaryStarts = new Set(tokensOf(doc).flatMap((token) => (isOrdinaryToken(token) ? [token.span.start] : [])));
  return withOrdinaryWords(
    mentions,
    ordinaryStarts,
    doc.source,
    [...patternsOf(doc, "honorific"), ...patternsOf(doc, "name-title")],
    patternsOf(doc, "person-label"),
  );
};

/** 人を書く欄（語彙表 person-label）に書いた名前に印を付ける。一度ずつ書いた二つの形のうち、欄の形を正しい形と見る。 */
const labelledNamesOf = (doc: ProseDocument, mentions: readonly NameMention[]): NameMention[] => {
  const labels = patternsOf(doc, "person-label");
  const suffixes = patternsOf(doc, "person-suffix");
  return mentions.map((mention) =>
    isInPersonField(doc.source, mention.offset, mention.surface.length, labels, suffixes) ? { ...mention, labelled: true } : mention,
  );
};

/** 同じ名前を、文書の中で少しだけ違う形に書いた所（GitHub と Github、山田太郎 と 山田太朗）。少ないほうを指す。 */
export const nameVariant: Detector = (doc): Finding[] => {
  const prose = doc.prose ?? doc.source;
  const chars = variantCharsOf(doc);
  const mentions = labelledNamesOf(doc, ordinaryNamesOf(doc, withGivenNames(tokensOf(doc), doc.source, nameMentionsOf(doc, prose, chars))));
  const companies = companyMentionsOf(doc, prose);
  const inGroup = isGroupPairOf(
    companies,
    companyFormsOf(doc).map((form) => form.pattern),
  );
  const use = wordUseOf(tokensOf(doc));
  const variants = nameVariants(mentions, chars, spellingInputOf(doc), use)
    .map(({ mention, usual, kind }): Reported => ({ offset: mention.offset, name: mention.surface, usual, kind }))
    .filter((found) => notSpacingOnly(found) && !inGroup(found));
  const lookalikes = lookalikeSlipsIn(mentions, lookalikeCharsOf(doc)).map(({ mention, usual }) => ({
    offset: mention.offset,
    name: mention.surface,
    usual,
    kind: "lookalike",
  }));
  const names = [...variants, ...lookalikes.filter((found) => !overlapsAny(variants, found.offset, found.name.length))];
  const namesAndCompanies = [...names, ...companyFindings(doc, prose, companies, names)];
  const withTables = [...namesAndCompanies, ...tableFindings(doc, prose, mentions, namesAndCompanies).filter(notSpacingOnly)];
  const withPlaceNames = [...withTables, ...placeFindings(doc, prose, withTables, chars)];
  const units = placeUnitFindingsOf(doc, proseWithCells(prose, cellsOf(doc))).filter((found) => !overlapsAny(withPlaceNames, found.offset, found.name.length));
  const withPlaces = [...withPlaceNames, ...units];
  const withProducts = [...withPlaces, ...productFindings(doc, prose, withPlaces)];
  const withOrder = [...withProducts, ...orderFindings(doc, prose, withProducts)];
  const codes = modelCodeFindings(doc, prose).filter((code) => !overlapsAny(withOrder, code.offset, code.name.length));
  const withCodes = [...withOrder, ...codes];
  const titles = titleFindingsOf(prose, patternsOf(doc, "name-title-head")).filter((title) => !overlapsAny(withCodes, title.offset, title.name.length));
  const dictionary = doc.dictionary?.();
  const speller = dictionary === undefined ? undefined : spellerOf(doc, dictionary);
  const titled = [...withCodes, ...titles];
  const labels = linkLabelFindingsOf(doc.source, doc.markup?.links ?? []).filter((found) => !overlapsAny(titled, found.offset, found.name.length));
  const withTitles = [...titled, ...labels];
  const endings = [
    ...properEndingFindingsOf(doc, proseWithCells(prose, cellsOf(doc)), speller, companies, use.ordinary),
    ...lowercaseNameFindingsOf(doc.source, prose, speller),
  ].filter((found) => !overlapsAny(withTitles, found.offset, found.name.length));
  const isTwoThings = twoThingsIn(doc, tokensOf(doc), speller, use.ordinary);
  return [...withTitles, ...endings]
    .filter(({ name, usual }) => speller === undefined || !isDictionaryPair(name, usual, speller))
    .filter((found) => !isTwoThings(found) && !spellsAcronym(doc.source, found.offset, found.name))
    .filter((found) => !isExplainedInPlace(doc.source, found, patternsOf(doc, "list-conjunction")))
    .filter(notAnotherAuthorIn(doc))
    .toSorted((left, right) => left.offset - right.offset)
    .map(({ offset, name, usual, kind }) => ({
      rule: "",
      severity: "warning",
      line: 0,
      column: 0,
      quote: quoteAt(doc.source, offset),
      values: { name, usual, offset },
      variant: kind,
    }));
};
