import { bareUrls } from "../bare-url.ts";
import { entryIn } from "./lexicon-match.ts";
import { escapeRegExp } from "../orthography.ts";
import type { LexiconEntry, ProseDocument, Sentence, Span } from "../plugin.ts";

/** 利用条件の断り書きとして読む段落の文の数の上限。断り書きは一、二文で、これより長い最後の段落は本文の結び。 */
const MAX_NOTICE_SENTENCES = 3;

/** 文の中に、そのまま書いた URL かリンクがあるか。文の text では URL は空白に覆われているので、source で見る。 */
const isLinked = (doc: Pick<ProseDocument, "source" | "links">, sentence: Sentence): boolean =>
  bareUrls(doc.source.slice(sentence.span.start, sentence.span.end)).length > 0 ||
  doc.links.some((link) => link.start >= sentence.span.start && link.end <= sentence.span.end);

/** 利用許諾の版の番号（4.0）。「第 4 回」「4 種類」のような数は小数点を持たない。 */
const VERSION = /(?<![\d.])\d\.\d(?![\d.])/u;

/** 名前と版を書いて、どの利用条件かを URL 無しで決めている文（クリエイティブ・コモンズ 表示 4.0 国際 ライセンス）。 */
const isNamedVersion = (sentence: Sentence, names: readonly LexiconEntry[]): boolean =>
  VERSION.test(sentence.text) && names.some((name) => entryIn(sentence, name));

/** 名前の続き。かなか句読点か括弧で切れる（クリエイティブ・コモンズ 表示 - 継承 4.0 国際 ライセンス|の下に）。 */
const NAME_REST = /^[^ぁ-ゖ、。，（）()「」『』[\]\n]*/u;

/**
 * 公開の利用許諾の正式な名前（クリエイティブ・コモンズ 表示 4.0 国際 ライセンス）の範囲。名前から続く、版の番号を持つひと続き。
 * 中の空け方は利用許諾を出した団体の書き方なので、書き手の空け方に数えない。位置は text の先頭を 0 とする。
 */
export const licenceNameSpans = (text: string, names: readonly LexiconEntry[]): readonly Span[] =>
  names.flatMap((name) =>
    [...text.matchAll(new RegExp(escapeRegExp(name.pattern), "gu"))].flatMap((match) => {
      const written = `${match[0]}${NAME_REST.exec(text.slice(match.index + match[0].length))?.[0] ?? ""}`.trimEnd();
      return VERSION.test(written) ? [{ start: match.index, end: match.index + written.length }] : [];
    }),
  );

/** 段落の後ろに、空白のほかに何も無いか（表や箇条書きが続く段落は、文書を閉じていない）。 */
const closesDocument = (doc: Pick<ProseDocument, "source" | "prose">, end: number): boolean => (doc.prose ?? doc.source).slice(end).trim() === "";

/**
 * 文書の最後に置いた、利用条件の断り書きの段落の文（「本著作は … ライセンスの下に提供されています。内容は https://… でご確認ください。」）。
 * 掲載先が記事ごとに付ける決まり文句で、本文の調子や空け方とは別の書き手のもの。形で読む: 後ろに何も続かない短い段落で、
 * 利用条件の名前の語（cues、語彙表 licence-word）と、条件の本文へのリンクか URL とを、同じ文に持つもの。公開の利用許諾の名前
 * （names、語彙表 licence-name）と版の番号を書いた文は、それだけで条件が決まるので URL が無くてもよい。
 * 語と URL が別の文にあるだけの結び（「ライセンスの選び方が要る。詳しくは https://… を参照。」）は、書き手の本文として残す。
 */
export const licenceNoticeSentences = (
  doc: Pick<ProseDocument, "source" | "prose" | "links" | "paragraphs">,
  cues: readonly LexiconEntry[],
  names: readonly LexiconEntry[] = [],
): ReadonlySet<Sentence> => {
  const last = doc.paragraphs.at(-1);
  if (last === undefined || doc.paragraphs.length < 2 || last.sentences.length > MAX_NOTICE_SENTENCES) return new Set();
  const isNotice = (sentence: Sentence): boolean => cues.some((cue) => entryIn(sentence, cue)) && (isLinked(doc, sentence) || isNamedVersion(sentence, names));
  return new Set(closesDocument(doc, last.span.end) && last.sentences.some(isNotice) ? last.sentences : []);
};
