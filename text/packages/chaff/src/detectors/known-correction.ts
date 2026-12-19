import type { Detector, Finding, LexiconEntry, ProseDocument, Sentence } from "../plugin.ts";
import { entryRanges } from "./lexicon-match.ts";
import { headingSentences } from "./heading-sentences.ts";
import { escapeRegExp } from "../orthography.ts";
import { correctionIn, editBetween, type Correction, type Edit } from "../correction-edit.ts";

/** 語彙表の一組。pattern が誤った形、instead_of が正しい形。 */
type Pair = { readonly entry: LexiconEntry; readonly wrong: string; readonly edit: Edit };

/** 見つけた誤り 1 つ。offset は文書の上の位置。 */
type Hit = { readonly sentence: Sentence; readonly offset: number; readonly correction: Correction };

const pairsOf = (entries: readonly LexiconEntry[]): Pair[] =>
  entries.flatMap((entry) =>
    entry.instead_of === undefined || entry.pattern === "" ? [] : [{ entry, wrong: entry.pattern, edit: editBetween(entry.pattern, entry.instead_of) }],
  );

/** 語彙表 period-spelling の古い綴り（publick、shew）がこれだけ出れば、文書はその時代の綴りのまま。一語だけなら引用や名前のこともある。 */
const MIN_PERIOD_MARKS = 2;

const PERIOD_GROUP = "period-spelling";

/** 文書が 1800 年ごろより前の綴りで書かれているか。そうなら、その時代の綴りだった組（maintainance）は誤りではない。 */
const writesPeriodSpelling = (doc: ProseDocument): boolean => {
  const marks = new Set((doc.lexicons[PERIOD_GROUP] ?? []).map((entry) => entry.pattern.toLowerCase()));
  if (marks.size === 0) return false;
  const words = (doc.prose ?? doc.source).toLowerCase().match(/\p{L}+/gu) ?? [];
  return words.filter((word) => marks.has(word)).length >= MIN_PERIOD_MARKS;
};

const entriesFor = (doc: ProseDocument, entries: readonly LexiconEntry[]): readonly LexiconEntry[] =>
  entries.some((entry) => entry.group === PERIOD_GROUP) && writesPeriodSpelling(doc) ? entries.filter((entry) => entry.group !== PERIOD_GROUP) : entries;

const LATIN_EDGE = /[A-Za-z0-9]/u;

/** 英字の語は語の途中に当てない（"teh" は "Tehran" の中に無い）。かなと漢字は字で語の切れ目を決められないので、品詞が無ければ字の並びで照らす。 */
const wordPattern = (wrong: string): RegExp => {
  const before = LATIN_EDGE.test(wrong.charAt(0)) ? "(?<![\\p{L}\\p{N}])" : "";
  const after = LATIN_EDGE.test(wrong.charAt(wrong.length - 1)) ? "(?![\\p{L}\\p{N}])" : "";
  return new RegExp(`${before}${escapeRegExp(wrong)}${after}`, "giu");
};

const hitAt = (sentence: Sentence, start: number, correction: Correction | undefined): Hit[] =>
  correction === undefined ? [] : [{ sentence, offset: start, correction }];

/** 品詞が無い文。字の並びで、英字の語の切れ目を守って照らす。指すのは当たった字全体。 */
const textHits = (sentence: Sentence, pair: Pair): Hit[] =>
  [...sentence.text.matchAll(wordPattern(pair.wrong))].flatMap((match) =>
    hitAt(sentence, sentence.span.start + match.index, correctionIn(match[0], pair.wrong, pair.edit, [match[0].length])),
  );

/** 語の原形で照らすと、正しい形（first served）が誤りの形（first serve）の活用に当たることがある。書いた字がもう正しい形なら誤りではない。 */
const isCorrected = (written: string, entry: LexiconEntry): boolean => written.toLowerCase() === entry.instead_of?.toLowerCase();

/** 品詞のある文。語の並びで照らすので、語の途中には当たらない（「ですすべて」の「ですす」）。指すのは違う所を含む語まで。 */
const tokenHits = (sentence: Sentence, pair: Pair, source: string): Hit[] => {
  const tokens = sentence.tokens ?? [];
  return entryRanges(sentence, pair.entry).flatMap((range) => {
    const words = tokens.slice(range.start, range.end);
    const start = words[0]?.span.start ?? 0;
    const written = source.slice(start, words.at(-1)?.span.end ?? start);
    const boundaries = words.map((word) => word.span.end - start);
    return written === "" || isCorrected(written, pair.entry) ? [] : hitAt(sentence, start, correctionIn(written, pair.wrong, pair.edit, boundaries));
  });
};

/** 字の並びで当たった所のうち、両端が文の語の切れ目にあるもの。語彙表の語を解析器が文の中と違う切り方にした（「ますす」）ときの拾い直し。 */
const alignedTextHits = (sentence: Sentence, pair: Pair, edges: WordEdges): Hit[] =>
  textHits(sentence, pair).filter((hit) => edges.starts.has(hit.offset) && edges.ends.has(hit.offset + pair.wrong.length));

/** 文の語の始まりと終わり。組ごとに作り直すと、組の数と文の長さの積になる。 */
type WordEdges = { readonly starts: ReadonlySet<number>; readonly ends: ReadonlySet<number> };

const edgesOf = (sentence: Sentence): WordEdges => {
  const tokens = sentence.tokens ?? [];
  return { starts: new Set(tokens.map((token) => token.span.start)), ends: new Set(tokens.map((token) => token.span.end)) };
};

const hitsIn = (sentence: Sentence, pairs: readonly Pair[], source: string): Hit[] => {
  const edges = edgesOf(sentence);
  return pairs.flatMap((pair) => {
    if (sentence.tokens === undefined || (pair.entry.tokens?.length ?? 0) === 0) return textHits(sentence, pair);
    return [...tokenHits(sentence, pair, source), ...alignedTextHits(sentence, pair, edges)];
  });
};

/** チームが names に並べた名前の中の字（「黒ひげ危機一発」の「危機一発」）は、その字のまま正しい。 */
const isInTeamName = (doc: ProseDocument, hit: Hit): boolean =>
  (doc.names ?? []).some((name) =>
    [...hit.sentence.text.matchAll(new RegExp(escapeRegExp(name), "giu"))].some((match) => {
      const start = hit.sentence.span.start + match.index;
      return start <= hit.offset && hit.offset + hit.correction.matched.length <= start + match[0].length;
    }),
  );

/** 一つの所に二つの組が当たったら、語彙表で先に書いた組だけ。 */
const firstAtEachOffset = (hits: readonly Hit[]): Hit[] => hits.filter((hit, at) => hits.findIndex((other) => other.offset === hit.offset) === at);

const INLINE_CODE = /(?<!`)(?<ticks>`+)(?!`).*?(?<!`)\k<ticks>(?!`)/gu;

/** 見出しの中の誤り。見出しの文はコードを覆っていない（本文の文は覆ってある）ので、コードの中の字をここで除く。 */
const headingHits = (doc: ProseDocument, pairs: readonly Pair[]): Hit[] =>
  headingSentences(doc).flatMap((sentence) => {
    const code = [...sentence.text.matchAll(INLINE_CODE)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
    const isCode = (at: number): boolean => code.some((span) => span.start <= at && at < span.end);
    return hitsIn(sentence, pairs, doc.source).filter((hit) => !isCode(hit.offset - sentence.span.start));
  });

/**
 * 誤りと正しい形の組の語彙表（pattern が誤り、instead_of が正しい形）。文書の中で誤った形を見つけ、正しい形を添えて言う。
 * どの組を誤りとするかは語彙表が決め、detector は語の切れ目と大文字と、組のどこが違うかだけを扱う。
 */
export const knownCorrection: Detector = (doc, options): Finding[] => {
  const pairs = pairsOf(entriesFor(doc, options.lexicon ?? []));
  const hits = [...doc.sentences.flatMap((sentence) => hitsIn(sentence, pairs, doc.source)), ...headingHits(doc, pairs)];
  return firstAtEachOffset(hits.toSorted((left, right) => left.offset - right.offset))
    .filter((hit) => !isInTeamName(doc, hit))
    .map((hit) => ({
      rule: "",
      severity: "warning",
      line: 0,
      column: 0,
      quote: hit.sentence.text.trim(),
      values: { matched: hit.correction.matched, suggestion: hit.correction.suggestion, offset: hit.offset },
    }));
};
