import type { Detector, Finding, Lexicon, LexiconEntry, Paragraph, ProseDocument, Sentence } from "../plugin.ts";
import { wordsOf } from "./structure.ts";
import { MIN_DOCUMENT_LENGTH } from "./signals.ts";
import { entryIn, entryOpens } from "./lexicon-match.ts";
import { contrastSentences, type ContrastWords } from "./contrast-frame.ts";
import { placeholderSpans } from "./placeholder-text.ts";
import { followsInlineCode } from "./code-before.ts";
import { isSentenceTail } from "./opener-tail.ts";
import { entriesForGenre } from "../lexicon-genres.ts";

// 生成文に多い形。語はどれも言語パッケージの語彙表が持ち、ここは形だけを知る。

const PER = 1000;
/** 密度は小数 1 桁まで。日本語の 1000 字あたりは 1 と 2 の間で人と生成文が分かれる。 */
const TENTHS = 10;
/** 重みの合計を 10 倍した点で比べる（ai-tell と同じ）。重み 0.5 の言い回し 2 つで 10。 */
const SCORE_SCALE = 10;
/** 1 つは重なりではない。短い文書では 1 つでも密度が上限を超えるので、数でも止める。 */
const PILE = 2;

/** 当たった文と語。offset は指摘する位置で、無ければ文の頭。 */
type Hit = { readonly sentence: Sentence; readonly matched: string; readonly offset?: number; readonly entry?: LexiconEntry };

const findingOf = (hit: Hit, values: Readonly<Record<string, number>>): Finding => ({
  rule: "",
  severity: "info",
  line: 0,
  column: 0,
  quote: hit.sentence.text.trim(),
  values: { matched: hit.matched, ...values, offset: hit.offset ?? hit.sentence.span.start },
});

/** 1000 語（日本語は 1000 字）あたりの数が上限を超えたら、当たった文をすべて言う。短い文書は密度が暴れるので測らない。 */
export const densityFindings = (doc: ProseDocument, hits: readonly Hit[], limit: number): Finding[] => {
  const length = wordsOf(doc);
  if (hits.length < PILE || length < MIN_DOCUMENT_LENGTH[doc.lengthUnit]) return [];
  const density = Math.round((hits.length / length) * PER * TENTHS) / TENTHS;
  return density <= limit ? [] : hits.map((hit) => findingOf(hit, { count: hits.length, density, limit }));
};

const firstIn = (sentence: Sentence, lexicon: Lexicon): LexiconEntry | undefined => lexicon.find((entry) => entryIn(sentence, entry));

const contrastWordsOf = (doc: ProseDocument, frames: Lexicon): ContrastWords => ({
  frames,
  leads: doc.lexicons["contrast-lead"] ?? [],
  turns: doc.lexicons["contrast-turn"] ?? [],
  amounts: doc.lexicons["contrast-amount"] ?? [],
});

/** 対比の枠は、一つなら論点の整理。二つ目から数える（割合の上限が、長い文書の二つを落とす）。 */
const MIN_CONTRASTS = 2;
/**
 * 枠が 1000 語（日本語は 1000 字）に 1 つ以下なら重なっていない。文の長い文書（有価証券報告書の方針の節）は文の数が少なく、
 * 離れた二つの枠でも割合が上限を超える。生成文は短い文書に二つ三つを詰める。
 */
const MIN_CONTRAST_DENSITY = 1;
const PERCENT = 100;

/** 文書の言語の文のうち、対比の枠で書いた文の割合（百分率、小数 1 桁）。文の長さが言語で違っても同じ物差しで比べられる。 */
export const contrastShare = (doc: ProseDocument, contrasts: number): number => {
  const sentences = doc.sentences.filter((sentence) => sentence.embeddedLanguage === undefined).length;
  return sentences === 0 ? 0 : Math.round((contrasts / sentences) * PERCENT * TENTHS) / TENTHS;
};

/** 対比の枠（It's not X, it's Y、単なる X ではなく）。1 つなら論点の整理だが、文の割合が上限を超えると言い回しの癖になる。 */
export const contrastFraming: Detector = (doc, options): Finding[] => {
  const words = contrastWordsOf(doc, options.lexicon ?? []);
  const hits = contrastSentences(doc.sentences, words)
    .filter((sentence) => sentence.embeddedLanguage === undefined)
    .map((sentence) => ({ sentence, matched: (firstIn(sentence, words.frames) ?? firstIn(sentence, words.leads))?.pattern ?? "" }));
  const length = wordsOf(doc);
  if (hits.length < MIN_CONTRASTS || length < MIN_DOCUMENT_LENGTH[doc.lengthUnit] || hits.length * PER <= length * MIN_CONTRAST_DENSITY) return [];
  const share = contrastShare(doc, hits.length);
  return share <= options.limit ? [] : hits.map((hit) => findingOf(hit, { count: hits.length, share, limit: options.limit }));
};

/** 語彙表の語で始まる文。 */
const openerHits = (doc: ProseDocument, lexicon: Lexicon): Hit[] =>
  doc.sentences.flatMap((sentence) => {
    const opener = lexicon.find((entry) => entryOpens(sentence, entry));
    return opener === undefined ? [] : [{ sentence, matched: opener.pattern, entry: opener }];
  });

/** 文頭の決まった接ぎ（Moreover、さらに）の密度。話を運ぶ語（However、また）は語彙表に入れない。 */
export const openerDensity: Detector = (doc, options): Finding[] => densityFindings(doc, openerHits(doc, options.lexicon ?? []), options.limit);

/**
 * 予告の文頭（重要なのは、Here's the thing）の数。limit は指摘に要る数。
 * 密度ではなく数で見る。人の記事も長さによらず 1 つ 2 つは書き、生成文は短い記事にも重ねる。
 */
/** Where the sentence's first word starts: its span may begin with the blanks that masked code left. */
const firstWordAt = (sentence: Sentence): number => sentence.span.start + sentence.text.length - sentence.text.trimStart().length;

/** 語彙表の語で始まるが、その語の後ろが助動詞だけの文（だからである。）。前の文の終わりで、文を始める語ではない。 */
const opensTail = (hit: Hit): boolean => hit.entry !== undefined && isSentenceTail(hit.sentence, hit.entry);

export const openerPile: Detector = (doc, options): Finding[] => {
  // A sentence that opens with inline code (`explain` でも) opens with the code, not with the word after it.
  const hits = openerHits(doc, options.lexicon ?? []).filter((hit) => !followsInlineCode(doc.source, doc.prose, firstWordAt(hit.sentence)) && !opensTail(hit));
  return hits.length === 0 || hits.length < options.limit ? [] : hits.map((hit) => findingOf(hit, { count: hits.length, limit: options.limit }));
};

const distinct = (lexicon: Lexicon): LexiconEntry[] => [...new Map(lexicon.map((entry) => [entry.pattern.toLowerCase(), entry])).values()];

const weightOf = (entry: LexiconEntry): number => entry.weight ?? 1;

const keyOf = (entry: LexiconEntry): string => entry.pattern.toLowerCase();

type Tally = { readonly score: number; readonly counted: ReadonlySet<string>; readonly hits: readonly Hit[] };

const NOTHING: Tally = { score: 0, counted: new Set(), hits: [] };

/** 1 つの文を足す。重みは、まだ数えていない語のうち最も重いもの。文の語はすべて数えたことにする。 */
const withSentence = (tally: Tally, sentence: Sentence, inSentence: readonly LexiconEntry[]): Tally => {
  const fresh = inSentence.filter((entry) => !tally.counted.has(keyOf(entry)));
  const added = fresh.length === 0 ? 0 : Math.max(...fresh.map(weightOf));
  const matched = (fresh[0] ?? inSentence[0])?.pattern ?? "";
  return {
    score: tally.score + added,
    counted: new Set([...tally.counted, ...inSentence.map(keyOf)]),
    hits: [...tally.hits, { sentence, matched }],
  };
};

/** Whether an entry counts in a sentence where it stands. */
type Placement = (sentence: Sentence, entry: LexiconEntry) => boolean;

/** 語彙表の group が言う、語を数える段落。返事の頭の相づち（もちろんです！）は最初の段落、終わりの申し出（〜しましょうか？）は最後の段落。 */
const PLACED_PARAGRAPH: Readonly<Record<string, (doc: ProseDocument) => Paragraph | undefined>> = {
  opening: (doc) => doc.paragraphs[0],
  closing: (doc) => doc.paragraphs.at(-1),
};

const placementOf = (doc: ProseDocument): Placement => {
  const starts = new Map(Object.entries(PLACED_PARAGRAPH).map(([group, pick]) => [group, new Set(pick(doc)?.sentences.map((each) => each.span.start))]));
  return (sentence, entry) => {
    const allowed = entry.group === undefined ? undefined : starts.get(entry.group);
    return allowed === undefined || allowed.has(sentence.span.start);
  };
};

/**
 * 1 つの文は 1 つの言い回しとして数える（Let me know if you'd like a more detailed breakdown は礼 1 つ）。
 * 前の文で数えた語は、別の文にあっても数えない（I hope this helps を 2 回書いても礼 1 つ）。
 */
const tallyOf = (sentences: readonly Sentence[], entries: readonly LexiconEntry[], placed: Placement): Tally =>
  sentences.reduce<Tally>((tally, sentence) => {
    const inSentence = entries.filter((entry) => entryIn(sentence, entry) && placed(sentence, entry));
    return inSentence.length === 0 ? tally : withSentence(tally, sentence, inSentence);
  }, NOTHING);

/**
 * 会話の返事の名残（As of my last knowledge update、私の知識は）。重みを足した点が上限に届いたら、当たった文をすべて言う。
 * 名残そのもの（知識の期限、AI としての断り）は 1 つで届き、人も書く礼（I hope this helps）は 2 つ重なって届く。
 * group の付いた語は、その段落にあるときだけ数える。genres の付いた語は、そのジャンルでだけ数える。
 */
export const assistantResidue: Detector = (doc, options): Finding[] => {
  const tally = tallyOf(doc.sentences, distinct(entriesForGenre(options.lexicon ?? [], options.genre)), placementOf(doc));
  const score = Math.round(tally.score * SCORE_SCALE);
  if (tally.hits.length === 0 || score < options.limit) return [];
  return tally.hits.map((hit) => findingOf(hit, { count: tally.counted.size, density: score, limit: options.limit }));
};

/** 埋め忘れた雛形の空欄（[Your Name]、【会社名】、TBD: …）。1 つでも埋め忘れなので、段は数ではなく指摘の重さを決める。 */
export const unfilledPlaceholder: Detector = (doc, options): Finding[] =>
  doc.sentences
    .flatMap((sentence) =>
      placeholderSpans(sentence.text, options.lexicon ?? []).map((span) => ({
        sentence,
        matched: sentence.text.slice(span.start, span.end),
        offset: sentence.span.start + span.start,
      })),
    )
    .map((blank) => findingOf(blank, {}));
