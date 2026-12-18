import type { Detector, DetectorOptions, Finding, Lexicon, LexiconEntry, ProseDocument, Sentence } from "../plugin.ts";
import { entryEnds, entryIn, entryOpens, entryRanges, entryWrittenIn } from "./lexicon-match.ts";
import { externalLinkTitleSpans } from "../link-title.ts";
import { referenceListSpans } from "../reference-lists.ts";
import { mentionCuesOf, onlyInTitles, onlyMentioned } from "./mentioned-phrase.ts";
import { inFigurativeContext, phraseContextsOf } from "./phrase-context.ts";
import { closingSentences } from "../closing-paragraph.ts";
import { quotedPattern } from "./quoted-pattern.ts";
import { spokenTurns } from "../spoken-turns.ts";

/** 冒頭は先頭 2 段落ぶん。「どの記事にも当てはまる書き出し」は冒頭にあるときだけ問題。 */
const OPENING_SENTENCES = 4;

/**
 * 見る範囲を絞る。同じ語でも、どこにあるかで意味が変わる。
 * 「まとめると」は結びなら定型だが、本文の途中なら普通の接続。
 */
const inScope = (doc: ProseDocument, where: string | undefined): readonly Sentence[] => {
  if (where === "opening") return doc.sentences.slice(0, OPENING_SENTENCES);
  if (where === "closing") return closingSentences(doc.sections, doc.paragraphs);
  return doc.sentences;
};

type Hit = { readonly sentence: Sentence; readonly matched: string };

/** Whether the entry's words in the sentence count as a use. phrase-match counts every one. */
type IsUsed = (sentence: Sentence, entry: LexiconEntry) => boolean;

/** Some place of the entry in the sentence is not followed by a word of a part of speech the entry names in not_before_pos. Without tokens every place counts. */
const freeOfNextWord = (sentence: Sentence, entry: LexiconEntry): boolean => {
  const blocked = entry.not_before_pos;
  const tokens = sentence.tokens;
  const ranges = entryRanges(sentence, entry);
  if (blocked === undefined || tokens === undefined || ranges.length === 0) return true;
  return ranges.some((range) => !blocked.includes(tokens[range.end]?.pos ?? ""));
};

/** An entry marked opens counts only at the head of the sentence: 「近年、」 opens a stock opening, 「その後、近年の」 is a plain word. */
const writtenIn = (sentence: Sentence, entry: LexiconEntry): boolean =>
  (entry.opens === true ? entryOpens(sentence, entry) : entryIn(sentence, entry)) && freeOfNextWord(sentence, entry);

/** The entry the sentence holds; one written in the very form (reverted back) wins over one met through its base form (revert back). */
const entryHeldBy = (sentence: Sentence, lexicon: Lexicon, isUsed: IsUsed): LexiconEntry | undefined => {
  const held = lexicon.filter((entry) => writtenIn(sentence, entry) && isUsed(sentence, entry));
  return held.find((entry) => entryWrittenIn(sentence, entry)) ?? held[0];
};

const hitsIn = (sentences: readonly Sentence[], lexicon: Lexicon, isUsed: IsUsed = () => true): Hit[] =>
  sentences.flatMap((sentence) => {
    const matched = entryHeldBy(sentence, lexicon, isUsed);
    return matched === undefined ? [] : [{ sentence, matched: quotedPattern(matched.pattern) }];
  });

const findingsOf = (hits: readonly Hit[], limit: number, count = hits.length): Finding[] =>
  hits.map((hit) => ({
    rule: "",
    severity: "warning",
    line: 0,
    column: 0,
    quote: hit.sentence.text.trim(),
    values: { matched: hit.matched, count, limit, offset: hit.sentence.span.start },
  }));

const phraseHits = (doc: ProseDocument, options: DetectorOptions, isUsed?: IsUsed): Hit[] => {
  const lexicon = options.lexicon ?? [];
  return lexicon.length === 0 ? [] : hitsIn(inScope(doc, options.where), lexicon, isUsed);
};

/**
 * 語彙表との照合。detector は共通で、語彙だけが言語別に差し替わる。spec §11。
 * これが L2 の全体像で、新しい言語は語彙表を書くだけで動く。limit は指摘に要る数で、1 なら 1 つ目から言う。
 */
export const phraseMatch: Detector = (doc, options): Finding[] => {
  const hits = phraseHits(doc, options);
  return hits.length < options.limit ? [] : findingsOf(hits, options.limit);
};

/** phrase-match の、isUsed が使ったと読む出現だけを数える版。言い回しごとの例外を持つ rule が使う。 */
export const phraseMatchWhere = (doc: ProseDocument, options: DetectorOptions, isUsed: IsUsed): Finding[] => {
  const hits = phraseHits(doc, options, isUsed);
  return hits.length < options.limit ? [] : findingsOf(hits, options.limit);
};

/**
 * phrase-match の、言葉として名指しただけの言い回し（the phrase "…", 「…」という言い方）を数えない版（mentioned-phrase.ts）。
 * 参考文献のリンクに写した外のページの題名（[文章の極意は…](https://…)）と、文献一覧に写した著作の題の言い回しも、書き手の言葉ではないので数えない。
 * 字どおりの意味にも読める言い回し（at the end of the day）は、cliche-figurative が言う比喩の文脈の文だけで数える（phrase-context.ts）。
 */
export const phraseInUse: Detector = (doc, options): Finding[] => {
  const cues = mentionCuesOf(doc.lexicons["mention-cue"] ?? []);
  const headings = (doc.lexicons["reference-list-heading"] ?? []).map((entry) => entry.pattern);
  const titles = [...externalLinkTitleSpans(doc.source, doc.links), ...referenceListSpans(doc.source, headings)];
  const figurative = phraseContextsOf(doc.lexicons["cliche-figurative"] ?? []);
  const hits = phraseHits(
    doc,
    options,
    (sentence, entry) => !onlyMentioned(sentence, entry, cues) && !onlyInTitles(sentence, entry, titles) && inFigurativeContext(sentence, entry, figurative),
  );
  return hits.length < options.limit ? [] : findingsOf(hits, options.limit);
};

type Uses = { readonly sentence: Sentence; readonly matched: string; readonly count: number };

/**
 * 文の中の出現の数。語彙の語が重なっても（「させていただく」と「せていただく」）、終わる位置が同じなら一回。
 * 指摘が言う語は文の最初の出現のもの。同じ位置なら語彙表で先に書いた語（させていただく）。
 */
const usesIn = (sentence: Sentence, lexicon: Lexicon): Uses | undefined => {
  const found = lexicon.map((entry) => ({ entry, ends: entryEnds(sentence, entry) })).filter(({ ends }) => ends.length > 0);
  const first = found.toSorted((a, b) => Math.min(...a.ends) - Math.min(...b.ends))[0];
  if (first === undefined) return undefined;
  return { sentence, matched: quotedPattern(first.entry.pattern), count: new Set(found.flatMap(({ ends }) => ends)).size };
};

/**
 * 回数に上限がある語。数えるのは文ではなく出現で、一文に二度あれば二回。limit は許す回数で、それを超えたときだけ言う。
 * message の「N 回まで」と同じ向き。指摘は出現のある文ごとに一つ。
 * 話し手の名前を立てた議事録や対談の発言は、話した人の言葉の記録なので数えない。
 */
export const phraseCount: Detector = (doc, options): Finding[] => {
  const lexicon = options.lexicon ?? [];
  const turns = spokenTurns(doc.source);
  const isSpoken = (sentence: Sentence): boolean => turns.some((turn) => turn.start <= sentence.span.start && sentence.span.start < turn.end);
  const uses = inScope(doc, options.where)
    .flatMap((sentence) => usesIn(sentence, lexicon) ?? [])
    .filter((use) => !isSpoken(use.sentence));
  const total = uses.reduce((sum, use) => sum + use.count, 0);
  if (total <= options.limit) return [];
  return findingsOf(uses, options.limit, total);
};
