import type { Detector, Finding, Sentence, Span, Token } from "../plugin.ts";
import { isWithinAny, quotedIn } from "../quoted-span.ts";
import { scopedSentencesOf } from "../scoped-sentences.ts";

/**
 * 日本語の助詞の書き損じ。品詞解析で並びが一通りに決まる形だけ。
 * wo-ga-dekiru: 「英語を会話ができる」。「を」で受けた語を受ける動詞が無い（英語の会話ができる / 英語を会話できる の混ざった跡）。
 * tsuite-heading: 見出しの「料金ついて」。「について」の「に」が抜けた。
 * ni-koto: 「重要であるにことに」。述語の終わりと「こと」のあいだに、余計な「に」がある。
 * to-suru: 「問題されていない」。「とする」でしか「する」に付かない名詞の後ろで、「と」が抜けた。
 * missing-no: 「前項まで定めによらず」。「の」が抜けたので、解析器が名詞の「定め」を動詞に読んだ。
 */
export type ParticleSlip = {
  readonly variant: "wo-ga-dekiru" | "tsuite-heading" | "ni-koto" | "to-suru" | "missing-no";
  readonly first: Token;
  readonly last: Token;
};

/** 「〜ができる」「〜が可能」。できる は活用するので原形で、可能 は名詞なので書いた形で比べる。 */
const ABLE_LEMMA = "できる";
const ABLE_NOUN = "可能";
/** 「を」と「が」のあいだの名詞の連なりの長さの上限。日常会話・本人確認のような複合語まで。 */
const MAX_NOUN_RUN = 3;

/** 「ついて」の「つい」。動詞「つく」の連用形を、書いた形と原形の両方で確かめる。 */
const TSUITE_SURFACE = "つい";
const TSUITE_LEMMA = "つく";
const TE = "て";
/** 一字の名詞（気・身・色）は「つく」と合わさって別の言い方（気がつく）になるので見ない。参加費のように接尾の付いた名詞は連なりで数える。 */
const MIN_TOPIC_LENGTH = 2;
/** 「ついて」の後ろに来てよいもの。見出しの終わりか、「ついての」で名詞に続く形だけ。 */
const AFTER_TSUITE = "の";

const NOMINAL: ReadonlySet<string> = new Set(["NOUN", "PROPN", "PRON"]);

const touches = (first: Token, second: Token): boolean => first.span.end === second.span.start;

const isParticle = (token: Token | undefined, surface: string): token is Token => token?.pos === "ADP" && token.surface === surface;

const isPlainNoun = (token: Token): boolean => token.pos === "NOUN" && token.features?.["Bound"] !== "Yes";

const isActionNoun = (token: Token): boolean => token.pos === "NOUN" && token.features?.["VerbForm"] === "Vnoun" && token.features["Bound"] !== "Yes";

const isAble = (token: Token | undefined): token is Token => token !== undefined && (token.lemma === ABLE_LEMMA || token.surface === ABLE_NOUN);

/** at の「を」から始まる、名詞の連なり（最後が動作の名詞）と「が」と「できる」。間に字のほかのものがあれば別の句。 */
const woGaDekiruAt = (tokens: readonly Token[], at: number): ParticleSlip | undefined => {
  const wo = tokens[at];
  if (!isParticle(wo, "を")) return undefined;
  // One past the limit, so a longer run shows as too long.
  const window = tokens.slice(at + 1, at + 2 + MAX_NOUN_RUN);
  const runLength = window.findIndex((token) => !isPlainNoun(token));
  const run = window.slice(0, runLength === -1 ? window.length : runLength);
  const [ga, able] = [tokens[at + 1 + run.length], tokens[at + 2 + run.length]];
  const last = run.at(-1);
  if (run.length === 0 || run.length > MAX_NOUN_RUN || last === undefined || !isActionNoun(last)) return undefined;
  if (!isParticle(ga, "が") || !isAble(able)) return undefined;
  const chain = [wo, ...run, ga, able];
  return chain.every((token, index) => index === 0 || touches(chain[index - 1] ?? token, token))
    ? { variant: "wo-ga-dekiru", first: wo, last: able }
    : undefined;
};

/** at の名詞と、その前に付いた名詞の連なりの字（参加費 = 参加 + 費）。 */
const nounRunBefore = (tokens: readonly Token[], at: number): string => {
  const outside = (token: Token, index: number): boolean => !NOMINAL.has(token.pos) || (index < at && !touches(token, tokens[index + 1] ?? token));
  const start = tokens.slice(0, at + 1).findLastIndex(outside);
  return tokens
    .slice(start + 1, at + 1)
    .map((token) => token.surface)
    .join("");
};

const isTsuite = (token: Token | undefined): token is Token => token?.surface === TSUITE_SURFACE && token.lemma === TSUITE_LEMMA;

/** 見出しの at の名詞の後ろに、「に」を挟まずに「ついて」が付き、見出しがそこで終わるか「ついての」と続く。 */
const tsuiteHeadingAt = (tokens: readonly Token[], at: number): ParticleSlip | undefined => {
  const [topic, tsui, te] = [tokens[at], tokens[at + 1], tokens[at + 2]];
  if (topic === undefined || !NOMINAL.has(topic.pos) || nounRunBefore(tokens, at).length < MIN_TOPIC_LENGTH) return undefined;
  if (!isTsuite(tsui) || te?.surface !== TE || !touches(topic, tsui) || !touches(tsui, te)) return undefined;
  const rest = tokens.slice(at + 3).filter((token) => token.pos !== "PUNCT");
  return rest.length === 0 || rest[0]?.surface === AFTER_TSUITE ? { variant: "tsuite-heading", first: topic, last: te } : undefined;
};

export const tsuiteHeadingsIn = (tokens: readonly Token[]): ParticleSlip[] => tokens.flatMap((_, at) => tsuiteHeadingAt(tokens, at) ?? []);

/** 述語の終わり。動詞・助動詞・形容詞。 */
const PREDICATE: ReadonlySet<string> = new Set(["VERB", "AUX", "ADJ"]);
/** 解析器は「ことに」を一語の副詞に読むことがある。「事欠く」は一語の動詞なので入らない。 */
const KOTO: ReadonlySet<string> = new Set(["こと", "事", "ことに"]);
/** 「言うに事欠いて」の「欠く」。「にこと」の正しい形はこの言い回しだけ。 */
const KOTO_IDIOM_LEMMA = "欠く";

/** 述語の終わりのすぐ後ろの「に」と「こと」（重要であるにことに）。 */
const niKotoAt = (tokens: readonly Token[], at: number): ParticleSlip | undefined => {
  const [predicate, ni, koto] = [tokens[at - 1], tokens[at], tokens[at + 1]];
  if (predicate === undefined || !PREDICATE.has(predicate.pos) || !isParticle(ni, "に") || koto === undefined || !KOTO.has(koto.surface)) return undefined;
  if (!touches(predicate, ni) || !touches(ni, koto) || tokens[at + 2]?.lemma === KOTO_IDIOM_LEMMA) return undefined;
  const auxiliary = tokens[at - 2];
  const first = auxiliary !== undefined && auxiliary.pos === "AUX" && touches(auxiliary, predicate) ? auxiliary : predicate;
  return { variant: "ni-koto", first, last: koto };
};

/**
 * 「と」か「に」を挟まないと「する」に付かない名詞。解析器はこれらを「する」の付く名詞と読まない。
 * 「基本」「原則」は「基本しない」のように副詞として「する」の前に立つので入れない。
 */
const TO_SURU_NOUNS: ReadonlySet<string> = new Set(["問題", "対象", "前提", "目的", "目標", "中心"]);
const SURU_LEMMA = "する";

/** 「問題される」。見せる語は、すぐ後ろに付いた助動詞まで（問題され）。 */
const toSuruAt = (tokens: readonly Token[], at: number): ParticleSlip | undefined => {
  const [noun, suru, after] = [tokens[at], tokens[at + 1], tokens[at + 2]];
  if (noun?.pos !== "NOUN" || !TO_SURU_NOUNS.has(noun.surface) || suru?.pos !== "VERB" || suru.lemma !== SURU_LEMMA || !touches(noun, suru)) return undefined;
  const last = after?.pos === "AUX" && touches(suru, after) ? after : suru;
  return { variant: "to-suru", first: noun, last };
};

/** 「〜に基づく」「〜に従う」。前に来るのは名詞だけなので、動詞の連用形が来ていれば名詞の読みが外れている。 */
const BASED_ON: ReadonlySet<string> = new Set(["基づく", "従う"]);
/** 「〜による」は「寄る」とも書けて、動詞の連用形を受ける（迎えに寄った）。打ち消しの形（定めによらず）だけ見る。 */
const BY_LEMMA = "よる";
const NEGATION: ReadonlySet<string> = new Set(["ず", "ない", "ぬ"]);
/** 「本を返しに」「母に会いに」は「寄る」の目的なので、その前の助詞は見ない。 */
const PURPOSE_PARTICLES: ReadonlySet<string> = new Set(["の", "を", "に"]);

const isByNegated = (by: Token, after: Token | undefined): boolean =>
  by.lemma === BY_LEMMA && after !== undefined && NEGATION.has(after.surface) && touches(by, after);

/** 名詞を受ける「に基づく」「に従う」「によらず」の動詞。 */
const takesNoun = (head: Token | undefined, after: Token | undefined): head is Token =>
  head?.pos === "VERB" && ((head.lemma !== undefined && BASED_ON.has(head.lemma)) || isByNegated(head, after));

/** 目的の「に」を受けない助詞のすぐ後ろの、動詞の連用形。 */
const isStemAfterParticle = (particle: Token | undefined, verb: Token | undefined): particle is Token =>
  particle?.pos === "ADP" && !PURPOSE_PARTICLES.has(particle.surface) && verb?.pos === "VERB" && verb.features?.["Bound"] !== "Yes";

/** 助詞のすぐ後ろの動詞の連用形と「に」と「基づく・従う・よらず」（前項まで定めによらず）。 */
const missingNoAt = (tokens: readonly Token[], at: number): ParticleSlip | undefined => {
  const [particle, verb, ni, head, after] = [tokens[at], tokens[at + 1], tokens[at + 2], tokens[at + 3], tokens[at + 4]];
  if (verb === undefined || !isStemAfterParticle(particle, verb) || !isParticle(ni, "に") || !takesNoun(head, after)) return undefined;
  const chain = [particle, verb, ni, head];
  if (!chain.every((token, index) => index === 0 || touches(chain[index - 1] ?? token, token))) return undefined;
  return { variant: "missing-no", first: particle, last: after?.pos === "AUX" && touches(head, after) ? after : head };
};

export const particleSlipsIn = (tokens: readonly Token[]): ParticleSlip[] =>
  tokens.flatMap((_, at) => woGaDekiruAt(tokens, at) ?? niKotoAt(tokens, at) ?? toSuruAt(tokens, at) ?? missingNoAt(tokens, at) ?? []);

const spanOf = (slip: ParticleSlip): Span => ({ start: slip.first.span.start, end: slip.last.span.end });

/** 見せる語は、すぐ前に付いた名詞から（英語を会話ができる）。 */
const shownStart = (tokens: readonly Token[], slip: ParticleSlip): number => {
  const before = tokens[tokens.indexOf(slip.first) - 1];
  return before !== undefined && NOMINAL.has(before.pos) && touches(before, slip.first) ? before.span.start : slip.first.span.start;
};

const findingOf = (source: string, sentence: Sentence, slip: ParticleSlip): Finding => {
  const start = shownStart(sentence.tokens ?? [], slip);
  return {
    rule: "particle-slip",
    severity: "warning",
    line: 0,
    column: 0,
    quote: sentence.text.trim(),
    values: { word: source.slice(start, slip.last.span.end), offset: start },
    variant: slip.variant,
  };
};

const findingsIn = (source: string, sentence: Sentence, slips: readonly ParticleSlip[]): Finding[] => {
  const quoted = quotedIn(sentence);
  return slips.filter((slip) => !isWithinAny(quoted, spanOf(slip))).map((slip) => findingOf(source, sentence, slip));
};

/** 本文の文と、見出し。見出しは本文の文に入らないので、範囲つきの読みから取る。 */
export const particleSlip: Detector = (doc): Finding[] => [
  ...doc.sentences.flatMap((sentence) => findingsIn(doc.source, sentence, particleSlipsIn(sentence.tokens ?? []))),
  ...scopedSentencesOf(doc)
    .filter(({ scopes }) => scopes.includes("heading"))
    .flatMap(({ sentence }) => findingsIn(doc.source, sentence, tsuiteHeadingsIn(sentence.tokens ?? []))),
];
