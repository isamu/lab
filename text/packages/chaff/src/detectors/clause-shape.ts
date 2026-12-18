import type { Detector, DetectorOptions, Finding, Lexicon, ProseDocument, Sentence, Token } from "../plugin.ts";
import { isWithinAny, quotedIn } from "../quoted-span.ts";
import { definitionWordsOf, isParallelDefinition } from "./parallel-definition.ts";
import { continuesThrough } from "./register.ts";
import { beatsOf } from "./ending-refrain.ts";
import { proseStretches } from "./ending-run-items.ts";
import { isFlattenedTable } from "./sentence-parts.ts";

// The shape of a clause read from its words: how it ends, a paired word left alone, an adverb that needs a
// negation, a particle used where another one belongs. Every word comes from a lexicon; this file knows parts of speech.

const findingAt = (sentence: Sentence, offset: number, values: Readonly<Record<string, string | number>>): Finding => ({
  rule: "",
  severity: "info",
  line: 0,
  column: 0,
  quote: sentence.text.trim(),
  values: { ...values, offset },
});

const patternsOf = (lexicon: Lexicon | undefined, group?: string): ReadonlySet<string> =>
  new Set((lexicon ?? []).filter((entry) => group === undefined || entry.group === group).map((entry) => entry.pattern));

const isSpace = (token: Token | undefined): boolean => token !== undefined && token.surface.trim() === "";

/** The tokens of a sentence outside anything quoted in 「」『』, with their index in the sentence. */
const ownTokens = (sentence: Sentence): { readonly token: Token; readonly at: number }[] => {
  const quoted = quotedIn(sentence);
  return (sentence.tokens ?? []).flatMap((token, at) => (isWithinAny(quoted, token.span) ? [] : [{ token, at }]));
};

const wordOf = (token: Token): string => token.lemma ?? token.surface;

const isListed = (words: ReadonlySet<string>, token: Token | undefined): boolean =>
  token !== undefined && (words.has(token.surface) || words.has(wordOf(token)));

// --- ending-run: sentences in a row that end with the same words ---------------------------------------------

const TRAILING_POS: ReadonlySet<string> = new Set(["PUNCT", "SYM"]);
const TAIL_POS: ReadonlySet<string> = new Set(["AUX", "PART"]);
const VERBAL_POS: ReadonlySet<string> = new Set(["VERB"]);

/**
 * How a sentence ends: its closing auxiliaries, and the verb before them as written (しました, あります, 思います).
 * A noun before them is left out, so 必要です and 重要です end the same way. No auxiliary, no ending to compare.
 */
export const endingOf = (sentence: Sentence): string | undefined => {
  const tokens = (sentence.tokens ?? []).filter((token) => !isSpace(token));
  const last = tokens.findLastIndex((token) => !TRAILING_POS.has(token.pos));
  const head = tokens.slice(0, last + 1).findLastIndex((token) => !TAIL_POS.has(token.pos));
  if (head === last) return undefined;
  const headToken = tokens[head];
  const tail = tokens.slice(head + 1, last + 1).map((token) => token.surface);
  return [headToken !== undefined && VERBAL_POS.has(headToken.pos) ? headToken.surface : "", ...tail].join("");
};

type Ended = { readonly sentence: Sentence; readonly ending: string | undefined; readonly opensItem: boolean };

/** A label at the head of a sentence: a bracketed name (［通信関連］, 【部品】) or a name with leader dots (化学品事業……). */
const ITEM_LABEL = /^\s*(?:[［【[][^］】\]\n]{1,30}[］】\]]|[^\s。、]{1,20}[…‥]+)/u;

/** The sentence opens an item of a list written as running text: a new entry, not the next sentence of the one before. */
const opensItem = (sentence: Sentence): boolean => ITEM_LABEL.test(sentence.text);

/**
 * Runs of consecutive sentences with the same ending. A sentence with no ending to compare closes a run, and so does a
 * question run together with the next one inside a single sentence (これはリストか？順序付きか？などです。): it is not the writer's ending.
 * A table a converter flattened into a sentence (its cells and the note after it) closes a run too: its stop is the note's, not
 * the end of a sentence the writer built on the one before. A sentence opening a labelled item (［通信関連］…) starts a new run:
 * entries of a list end alike by design.
 */
export const endingRuns = (sentences: readonly Sentence[], eras: readonly string[] = []): Ended[][] =>
  sentences
    .map((sentence, index) => ({
      sentence,
      ending: continuesThrough(sentences, index) || isFlattenedTable(sentence.text, eras) ? undefined : endingOf(sentence),
      opensItem: opensItem(sentence),
    }))
    .reduce<Ended[][]>((runs, ended) => {
      const last = runs.at(-1) ?? [];
      const continues = ended.ending !== undefined && !ended.opensItem && last[0]?.ending === ended.ending;
      return continues ? [...runs.slice(0, -1), [...last, ended]] : [...runs, [ended]];
    }, [])
    .filter((run) => run[0]?.ending !== undefined);

const runFinding = (run: readonly Ended[], limit: number): Finding => {
  const first = run[0];
  return {
    rule: "",
    severity: "info",
    line: 0,
    column: 0,
    quote: run.map(({ sentence }) => sentence.text.trim()).join(""),
    values: { word: first?.ending ?? "", count: run.length, limit, offset: first?.sentence.span.start ?? 0 },
  };
};

/**
 * More than limit sentences in a row within one paragraph that end with the same words, unless they define different terms in one
 * frame. A refrain (いい船でした。…いい船でした。) counts once. A paragraph that opens with a flattened table (its header row) holds
 * the table's rows, cut at the stops inside their cells, not the writer's sentences, and is not read. A run that is over the
 * limit only by going across list items or table rows is not reported.
 */
export const endingRun: Detector = (doc, options): Finding[] => {
  const words = definitionWordsOf(options.lexicon);
  const eras = (doc.lexicons["calendar-era"] ?? []).map((entry) => entry.pattern);
  const being = patternsOf(options.lexicon, "being");
  const isOver = (sentences: readonly Sentence[]): boolean => beatsOf(sentences, being) > options.limit;
  const prose = doc.paragraphs.filter((paragraph) => !isFlattenedTable(paragraph.sentences[0]?.text ?? "", eras));
  return prose.flatMap((paragraph) =>
    endingRuns(paragraph.sentences, eras)
      .map((run) => ({ run, sentences: run.map(({ sentence }) => sentence) }))
      .filter(({ sentences }) => isOver(sentences) && !isParallelDefinition(sentences, words) && proseStretches(sentences).some(isOver))
      .map(({ run }) => runFinding(run, options.limit)),
  );
};

// --- unpaired-parallel: a word that lists by pairs (〜たり) used once, followed by another clause -----------------

const CONTENT_POS: ReadonlySet<string> = new Set(["VERB", "ADJ", "NOUN", "PROPN"]);

const nextWord = (tokens: readonly Token[], at: number): Token | undefined => tokens.slice(at + 1).find((token) => !isSpace(token));

/**
 * The marker is left alone when the sentence holds it once and what follows starts a new clause: a comma,
 * or a content word other than the lexicon's closer (〜たり、映画を見る / 〜たり見る). 〜たりする and 〜たりもする are whole.
 */
const leftAlone = (tokens: readonly Token[], at: number, closers: ReadonlySet<string>, commas: ReadonlySet<string>): boolean => {
  const next = nextWord(tokens, at);
  if (next === undefined) return false;
  if (commas.has(next.surface)) return true;
  return CONTENT_POS.has(next.pos) && !isListed(closers, next);
};

const CONJUNCTION = "CCONJ";

/**
 * The partner may be tagged an auxiliary: in 対応していたりと the tagger reads い|たり, with たり as AUX. After a verb or an
 * auxiliary (であったり) it still pairs with the first 〜たり, so it counts as a partner, though only a conjunction is
 * reported. After a noun (一日たりとも) it lists nothing.
 */
const PREDICATE_POS: ReadonlySet<string> = new Set(["VERB", "AUX"]);

const isMarkerAt = (tokens: readonly Token[], at: number): boolean => {
  const token = tokens[at];
  return token?.pos === CONJUNCTION || (token?.pos === "AUX" && PREDICATE_POS.has(tokens[at - 1]?.pos ?? ""));
};

const markersIn = (sentence: Sentence, markers: ReadonlySet<string>): { readonly token: Token; readonly at: number }[] =>
  ownTokens(sentence).filter(({ token, at }) => markers.has(token.surface) && isMarkerAt(sentence.tokens ?? [], at));

/** Opening brackets and quotation marks. The tagger reads a half-width ( or " as a noun, so the surface decides. */
const OPENING_MARKS: ReadonlySet<string> = new Set(["(", "（", "[", "［", "【", "〔", "「", "『", '"', "“", "'", "‘"]);

/**
 * A marker with no word before it, after an opening bracket or quotation mark or at the head of the sentence (並立助詞(たり)
 * が連続する), names the word as grammar instead of using it, so it has no verb to pair.
 */
const isMention = (tokens: readonly Token[], at: number): boolean => {
  const previous = tokens.slice(0, at).findLast((token) => !isSpace(token));
  return previous === undefined || previous.pos === "PUNCT" || OPENING_MARKS.has(previous.surface.trim());
};

/** A sentence that uses the lexicon's paired marker once and goes on without its partner. */
export const unpairedParallel: Detector = (doc, options): Finding[] => {
  const markers = patternsOf(options.lexicon, "marker");
  const closers = patternsOf(options.lexicon, "closer");
  const commas = patternsOf(options.lexicon, "comma");
  return doc.sentences.flatMap((sentence) => {
    const found = markersIn(sentence, markers);
    const only = found.length === 1 ? found[0] : undefined;
    if (only === undefined || only.token.pos !== CONJUNCTION || isMention(sentence.tokens ?? [], only.at)) return [];
    if (!leftAlone(sentence.tokens ?? [], only.at, closers, commas)) return [];
    return [findingAt(sentence, only.token.span.start, { word: only.token.surface })];
  });
};

// --- adverb-polarity: an adverb that wants a negation, in a sentence that has none ------------------------------

type Negations = { readonly words: ReadonlySet<string>; readonly prefixes: readonly string[] };

const negationsOf = (lexicon: Lexicon | undefined): Negations => ({
  words: new Set((lexicon ?? []).filter((entry) => entry.group === undefined).map((entry) => entry.pattern)),
  prefixes: [...patternsOf(lexicon, "prefix")],
});

/** A negating word (ない, 違う) or a word opening with a negating prefix (不十分, 無理). */
const isNegation = (token: Token, negations: Negations): boolean =>
  isListed(negations.words, token) || negations.prefixes.some((prefix) => token.surface.length > prefix.length && token.surface.startsWith(prefix));

type Placed = { readonly token: Token; readonly at: number };

/** A negation of the writer's own after the adverb; one inside a quotation does not answer it. */
const hasNegation = (own: readonly Placed[], from: number, negations: Negations): boolean =>
  own.some(({ token, at }) => at > from && isNegation(token, negations));

/** Each of the lexicon's adverbs (全然, 決して) with no word of the negation list after it in its sentence. */
export const adverbPolarity: Detector = (doc, options): Finding[] => {
  const adverbs = patternsOf(options.lexicon);
  const negations = negationsOf(doc.lexicons["negation-word"]);
  return doc.sentences.flatMap((sentence) => {
    const own = ownTokens(sentence);
    return own
      .filter(({ token, at }) => adverbs.has(token.surface) && !hasNegation(own, at, negations))
      .map(({ token }) => findingAt(sentence, token.span.start, { word: token.surface }));
  });
};

// --- origin-particle: a comparison particle (より) used for "from" -------------------------------------------------

/** Adverbs (順次) and punctuation (本日より、発送) stand between the particle and its head. */
const SKIPPED_POS: ReadonlySet<string> = new Set(["ADV", "PUNCT"]);
const PARTICLE = "ADP";
const NOMINAL_POS: ReadonlySet<string> = new Set(["NOUN", "PROPN"]);

/** The first word after the particle, past adverbs (順次) and a bound honorific prefix (ご連絡). */
const headAfter = (tokens: readonly Token[], at: number): number =>
  tokens.findIndex((token, index) => index > at && !isSpace(token) && !SKIPPED_POS.has(token.pos) && token.features?.["Bound"] !== "Yes");

/** The last noun of the compound that starts at head (新規受付, 受付開始): the compound is named by its last word. */
const compoundEnd = (tokens: readonly Token[], head: number): number => {
  const after = tokens.findIndex((token, index) => index > head && !isSpace(token) && !NOMINAL_POS.has(token.pos));
  const end = after === -1 ? tokens.length : after;
  return tokens.slice(head, end).reduce((last, token, offset) => (NOMINAL_POS.has(token.pos) ? head + offset : last), head);
};

const SENTENCE_STOP = "。";

/**
 * The head names a start or a sending (開始, 参る, 連絡). A noun head must be the action itself: a compound whose last
 * noun is listed (新規受付を開始, 受付開始します), followed by a light verb, the end of the sentence, or an object marker
 * whose verb is listed too; not a noun being compared (昨年より販売が増えた, 昨年より新規受付を増やした) or a compound
 * named by another noun (昨年より受付件数を増やした).
 */
const isOriginHead = (tokens: readonly Token[], head: number, heads: ReadonlySet<string>, objectMarkers: ReadonlySet<string>): boolean => {
  const token = tokens[head];
  if (token === undefined) return false;
  if (!NOMINAL_POS.has(token.pos)) return isListed(heads, token);
  const last = compoundEnd(tokens, head);
  if (!isListed(heads, tokens[last])) return false;
  const next = nextWord(tokens, last);
  if (next === undefined || next.surface === SENTENCE_STOP || next.features?.["VerbType"] === "Light") return true;
  return objectMarkers.has(next.surface) && isListed(heads, nextWord(tokens, tokens.indexOf(next)));
};

type ParticleWords = { readonly particles: ReadonlySet<string>; readonly heads: ReadonlySet<string>; readonly objectMarkers: ReadonlySet<string> };

const originsIn = (sentence: Sentence, words: ParticleWords): Token[] => {
  const tokens = sentence.tokens ?? [];
  return ownTokens(sentence)
    .filter(
      ({ token, at }) =>
        token.pos === PARTICLE && words.particles.has(token.surface) && isOriginHead(tokens, headAfter(tokens, at), words.heads, words.objectMarkers),
    )
    .map(({ token }) => token);
};

const particleWords = (doc: ProseDocument, options: DetectorOptions): ParticleWords => ({
  particles: patternsOf(options.lexicon),
  heads: patternsOf(doc.lexicons["origin-head"], "head"),
  objectMarkers: patternsOf(doc.lexicons["origin-head"], "object"),
});

/** The lexicon's particle where it marks a starting point (4月1日より開始), which the lexicon's rewrite says instead. */
export const originParticle: Detector = (doc, options): Finding[] => {
  const words = particleWords(doc, options);
  const rewrites = new Map((options.lexicon ?? []).map((entry) => [entry.pattern, entry.rewrite ?? ""]));
  return doc.sentences.flatMap((sentence) =>
    originsIn(sentence, words).map((token) => findingAt(sentence, token.span.start, { word: token.surface, suggestion: rewrites.get(token.surface) ?? "" })),
  );
};
