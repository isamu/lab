/**
 * 一文字を - で語の前に繋いだ名前（J-STAGE、X-RAY、T-Mobile、e-Gov）。前の一文字が新しい名前を作るので、中の大文字の語は
 * 略語ではない（J-STAGE は STAGE の説明を待たない）。後ろに一文字を繋いだ語（ITU-T、GOODS-S）は略語の一種で、略語は
 * 説明を待つまま。部品が二つとも二文字以上（RT-PCR）なら繋いだ略語のまま。
 */

type Span = { readonly start: number; readonly end: number };

// 語を空白で区切る文字（é、α、分けて書いた e と ́）や数字が接していれば長い語の一部。仮名や漢字は接していてよい（論文はJ-STAGEで）。
const SPACED_WORD_CHAR = String.raw`\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}\p{N}_&`;
const LETTER_JOINED_NAME = new RegExp(String.raw`(?<![${SPACED_WORD_CHAR}.-])[A-Za-z]-[A-Za-z]{2,}(?![${SPACED_WORD_CHAR}-]|\.[A-Za-z0-9])`, "gu");

/** 文の中の、一文字を - で語の前に繋いだ名前の範囲。 */
export const letterJoinedNameSpans = (text: string): Span[] =>
  [...text.matchAll(LETTER_JOINED_NAME)].map((match) => ({ start: match.index, end: match.index + match[0].length }));

/**
 * 大文字の語を - で頭だけ大文字の語に繋いだ名前（NITE SAFE-Lite）。後ろの語が名前を作るので、前の大文字は展開を待つ略語ではない。
 * 後ろに大文字で始まる語が続けば、見出しの語の頭を大文字にした書き方（NASA-Funded Research）で、前の大文字は略語のまま数える。
 * 小文字の語に繋いだもの（API-driven）と、大文字どうし（RT-PCR）も略語のまま。
 */
const CAPITAL_JOINED_NAME = new RegExp(
  String.raw`(?<![${SPACED_WORD_CHAR}.-])[A-Z]{2,6}-\p{Lu}\p{Ll}{2,}(?![${SPACED_WORD_CHAR}-]|\.[A-Za-z0-9]|[ \t]+\p{Lu})`,
  "gu",
);

/** 文の中の、大文字の語を頭だけ大文字の語に繋いだ名前の範囲。 */
export const capitalJoinedNameSpans = (text: string): Span[] =>
  [...text.matchAll(CAPITAL_JOINED_NAME)].map((match) => ({ start: match.index, end: match.index + match[0].length }));

/**
 * 頭だけ大文字の語に - で大文字を繋いだ名前（Quaybase-QN、Harbour-WS）。前の語が名前を作るので、後ろの大文字は展開を待つ略語ではない。
 * 前の語が接頭辞（Non-GAAP、Pre-IPO）なら名前ではなく、後ろの大文字は略語のまま。大文字がさらに続く形（Harbour-WS-2）も外さない。
 * 後ろに語が続けば、二つの部品がその名詞を修飾する書き方（the Reedcount-QPV method、the Lerwick-QPV agreement）で、大文字は略語のまま数える。
 * 行の終わりの後ろの大文字は、次の行の始まりで、続きの語ではない。
 */
const WORD_JOINED_CAPITALS = new RegExp(
  String.raw`(?<![${SPACED_WORD_CHAR}.-])(?<word>\p{Lu}\p{Ll}{2,})-[A-Z]{2,6}(?![${SPACED_WORD_CHAR}-]|\.[A-Za-z0-9]|[ \t]+\p{L}|[ \t]*\r?\n[ \t]*\p{Ll})`,
  "gu",
);

/** 文の中の、頭だけ大文字の語に大文字を繋いだ名前の範囲。prefixes は名前を作らない接頭辞（non、pre）。 */
export const wordJoinedCapitalSpans = (text: string, prefixes: readonly string[]): Span[] => {
  const prefix = new Set(prefixes.map((word) => word.toLowerCase()));
  return [...text.matchAll(WORD_JOINED_CAPITALS)]
    .filter((match) => !prefix.has((match.groups?.["word"] ?? "").toLowerCase()))
    .map((match) => ({ start: match.index, end: match.index + match[0].length }));
};
