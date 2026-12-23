/**
 * . で空白を挟まずに繋いだ語（GOV.UK、SAM.gov、README.md、ASP.NET）。ドメイン名やファイル名で、中の大文字は略語ではない。
 * 文の終わりの . は後ろに空白か行末が来る（…by the IRS. Then）ので、ここには当たらない。空白を落とした文の境目
 * （the IRS.Then、Mr.HAWLEY）は頭だけ大文字の部品で分かるので、部品は全部大文字か全部小文字（と数字）に限る。
 * 頭だけ大文字の語に大文字を繋いだ形（Style.ONS、Node.JS）も名前。ここだけは空白を落とした文の境目（in Lerwick.NASA staff）と
 * 同じ形だが、外すのはその場所だけで、語は残る。同じ略語が他の場所にあれば、そこで数える。
 */

type Span = { readonly start: number; readonly end: number };

const LABEL = "(?:[A-Z0-9][A-Z0-9-]*|[a-z0-9][a-z0-9-]*)";
const DOTTED_NAME = new RegExp(String.raw`(?<![A-Za-z0-9_&.-])${LABEL}(?:\.${LABEL})+(?![A-Za-z0-9_&])`, "gu");
const WORD_DOT_CAPITALS = /(?<![\p{L}\p{N}_&.@/-])\p{Lu}\p{Ll}{2,}\.[A-Z]{2,}(?![A-Za-z0-9_&-]|\.[A-Za-z0-9])/gu;

/** 文の中の、. で繋いだ名前の範囲。 */
export const dottedNameSpans = (text: string): Span[] =>
  [...text.matchAll(DOTTED_NAME), ...text.matchAll(WORD_DOT_CAPITALS)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
