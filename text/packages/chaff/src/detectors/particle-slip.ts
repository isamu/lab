import type { Detector, Finding, Sentence, Span, Token } from "../plugin.ts";
import { isWithinAny, quotedIn } from "../quoted-span.ts";

/**
 * 日本語の助詞の書き損じ。品詞解析で並びが一通りに決まる形だけ。
 * wo-ga-dekiru: 「英語を会話ができる」。「を」で受けた語を受ける動詞が無い（英語の会話ができる / 英語を会話できる の混ざった跡）。
 */
export type ParticleSlip = { readonly variant: "wo-ga-dekiru"; readonly first: Token; readonly last: Token };

/** 「〜ができる」「〜が可能」。できる は活用するので原形で、可能 は名詞なので書いた形で比べる。 */
const ABLE_LEMMA = "できる";
const ABLE_NOUN = "可能";
/** 「を」と「が」のあいだの名詞の連なりの長さの上限。日常会話・本人確認のような複合語まで。 */
const MAX_NOUN_RUN = 3;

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

export const particleSlipsIn = (tokens: readonly Token[]): ParticleSlip[] => tokens.flatMap((_, at) => woGaDekiruAt(tokens, at) ?? []);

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

export const particleSlip: Detector = (doc): Finding[] =>
  doc.sentences.flatMap((sentence) => {
    const quoted = quotedIn(sentence);
    return particleSlipsIn(sentence.tokens ?? [])
      .filter((slip) => !isWithinAny(quoted, spanOf(slip)))
      .map((slip) => findingOf(doc.source, sentence, slip));
  });
