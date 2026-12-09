// use-before-definition: where a sentence says where a term's meaning is set, before the term (措置法69条の3所定の小規模宅地等) or in
// a bracket right after it (臨時計算書類（第九条第一項に規定する臨時計算書類をいう。）). Pure.

const HAN = /\p{Script=Han}/u;
const OPENING = ["（", "("];
const CLOSING = /[）)]/u;
const BRACKET = /[（()）]/u;

/** text の end の前に続く漢字の並び。 */
const hanRunBefore = (text: string, end: number): string => {
  const chars = Array.from(text.slice(0, end));
  const start = chars.findLastIndex((char) => !HAN.test(char)) + 1;
  return chars.slice(start).join("");
};

/** text の start から続く漢字の並び。 */
const hanRunFrom = (text: string, start: number): string => {
  const chars = Array.from(text.slice(start));
  const end = chars.findIndex((char) => !HAN.test(char));
  return chars.slice(0, end === -1 ? chars.length : end).join("");
};

/** inside で word が現れる位置。 */
const placesOf = (inside: string, word: string): number[] =>
  Array.from({ length: inside.length }, (_, index) => index).filter((index) => inside.startsWith(word, index));

/**
 * 語（at から term）を含む漢字の語のすぐ後ろの括弧が、出どころの言葉に続けてその語を言い直しているか
 * （臨時計算書類（第九条第一項に規定する臨時計算書類をいう。）、種類創立総会（第八条に規定する種類創立総会をいう。）の創立総会）。
 * 読み手は、語の意味がどこで決まるかをその場で知る。括弧の中で語の前に書けるのは、語を含む漢字の語の頭の字だけ。
 */
const pointsToSourceInBracket = (text: string, at: number, term: string, markers: readonly string[]): boolean => {
  const head = hanRunBefore(text, at);
  const word = term + hanRunFrom(text, at + term.length);
  const after = text.slice(at + word.length);
  if (!OPENING.includes(after.charAt(0))) return false;
  const close = after.search(CLOSING);
  const inside = close === -1 ? after.slice(1) : after.slice(1, close);
  return placesOf(inside, word).some((index) => {
    const restatedHead = hanRunBefore(inside, index);
    const before = inside.slice(0, index - restatedHead.length);
    return head.endsWith(restatedHead) && markers.some((marker) => before.endsWith(marker));
  });
};

/** 語が、出どころを言う括弧（前の語の言い直し: 種類創立総会（第八条に規定する種類創立総会をいう。））の中にあるか。 */
const insideSourceBracket = (text: string, at: number, term: string, markers: readonly string[]): boolean => {
  const before = text.slice(0, at);
  const open = Math.max(...OPENING.map((opening) => before.lastIndexOf(opening)));
  if (open === -1 || BRACKET.test(before.slice(open + 1))) return false;
  const word = hanRunBefore(text, open);
  return word.includes(term) && pointsToSourceInBracket(text, open - word.length, word, markers);
};

/** 出どころの言葉の前に立つ、番地か名前の終わりの字（69条の3、同法）。「一般にいう」「特に」のような仮名の副詞は出どころではない。 */
const SOURCE_END = /[\p{N}\p{Script=Han}]$/u;

/** 語（text の at から term）の意味の出どころを読む関数。 */
export type SourceReading = (text: string, at: number, term: string, markers: readonly string[]) => boolean;

/** 語のすぐ前に、番地か名前に続けて語の意味の出どころを言う言葉がある（措置法69条の3所定の小規模宅地等）か。 */
export const citesSourceBefore: SourceReading = (text, at, _term, markers) => {
  const before = text.slice(0, at);
  return markers.some((marker) => before.endsWith(marker) && SOURCE_END.test(before.slice(0, -marker.length)));
};

/**
 * 語のすぐ後ろの括弧が語の意味の出どころを言うか、語がその括弧の中の言い直しか。括弧は「以下同じ」と同じに後ろの現れにも効くので、
 * 呼び出し側はそれより後ろの現れも数えない。
 */
export const sourcedInBracket: SourceReading = (text, at, term, markers) =>
  pointsToSourceInBracket(text, at, term, markers) || insideSourceBracket(text, at, term, markers);
