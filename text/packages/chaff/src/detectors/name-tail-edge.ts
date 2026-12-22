import type { Span, Token } from "../plugin.ts";
import { trailingAddressee, type AddresseeSuffix } from "./addressee-edge.ts";
import { endsInTitle, type TitleWords } from "./titled-run.ts";
import { trailingDecision } from "./decision-edge.ts";
import { trailingTitle, type AddresseeWords } from "./addressee-title-edge.ts";

/** 語の並びを end で切ったもの。end をまたぐ語（健康局長の「局長」）は、end の前の部分（局）だけ残す。 */
const cutAt = (tokens: readonly Token[], end: number): Token[] =>
  tokens.flatMap((token) => {
    if (token.span.end <= end) return [token];
    if (token.span.start >= end) return [];
    return [{ ...token, surface: token.surface.slice(0, end - token.span.start), span: { start: token.span.start, end } }];
  });

/**
 * 組織の名前に、その長を言う役職が付いた連なり（厚生労働省健康局長）か。宛名の行や名前の並びでなくても、役職を外した残り（文書全体の座標で
 * rest から役職を除いた範囲）が組織の名前（isName）なら、役職ごと一つの名前。残りが組織の名前でなければ（情報処理推進機構理事長）、違う。
 */
export const isOfficialTitle = (
  tokens: readonly Token[],
  rest: Span,
  text: string,
  words: AddresseeWords,
  isName: (tokens: readonly Token[], name: Span) => boolean,
): boolean => {
  const title = trailingTitle(text, words);
  if (title === undefined) return false;
  const name = { start: rest.start, end: rest.end - title.length };
  return isName(cutAt(tokens, name.end), name);
};

/** 漢字の連なりの、行の残り（after: 行の頭になければ undefined）と、名前の並びの 1 項目か（listItem）。 */
type EntryPlacement = { readonly after: string | undefined; readonly listItem: boolean };

/** 宛名の行（各国公私立高等専門学校長、…協会会長 殿）: 連なりが行の頭にあり、後ろは空白と宛先に付く語（addressee）だけ。 */
const isAddresseeLine = (run: EntryPlacement, addressee: readonly string[]): boolean => {
  const after = run.after?.trim();
  return after !== undefined && (after === "" || addressee.includes(after));
};

/** 宛名の行か、名前の並びの 1 項目。どちらも役職を付けた名前を 1 つずつ並べたもので、尻の役職は名前の外。 */
export const isNamedEntry = (run: EntryPlacement, addressee: readonly string[]): boolean => run.listItem || isAddresseeLine(run, addressee);

/**
 * 漢字の連なり run（文書全体の座標で span）の尻が、法令や制度の名前の後ろに付いて「その定めでは」を言う語（旧金融先物取引法上の「上」）で、
 * その前が法令・制度の名前（fixedName で閉じる）なら、その語。名前の後ろに付いた語で、名前の一部ではない。
 */
export const trailingStandpoint = (
  tokens: readonly Token[],
  span: Span,
  run: string,
  standpoints: readonly string[],
  fixedName: TitleWords,
): AddresseeSuffix | undefined => {
  const suffix = trailingAddressee(tokens, span.end, run, standpoints);
  if (suffix === undefined) return undefined;
  const body = tokens.filter((token) => span.start <= token.span.start && token.span.end <= suffix.start);
  return endsInTitle(body, fixedName) ? suffix : undefined;
};

/** 名前の後ろに付いた尻の語: 会議の名前の後ろの決めたことを言う語（〜協議会決定）か、法令の名前の後ろの「上」。 */
export const trailingAfterName = (
  tokens: readonly Token[],
  span: Span,
  run: string,
  words: {
    readonly decisions: readonly string[];
    readonly standpoints: readonly string[];
    readonly fixedName: TitleWords;
    readonly organisation: { readonly units: readonly string[] };
  },
): AddresseeSuffix | undefined =>
  trailingDecision(tokens, span.end, run, words.decisions, words.organisation.units) ??
  trailingStandpoint(tokens, span, run, words.standpoints, words.fixedName);
