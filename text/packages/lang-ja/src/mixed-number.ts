import { parseJapaneseNumber, toHalfWidth } from "./numbers.ts";

const MYRIADS = [
  ["兆", 1_000_000_000_000],
  ["億", 100_000_000],
  ["万", 10_000],
  ["", 1],
] as const;
const PLACES = [
  ["千", 1000],
  ["百", 100],
  ["十", 10],
  ["", 1],
] as const;

const UNDER_MYRIAD = PLACES.map(([place]) => `(?:(\\d+)${place})?`).join("");
const GROUPS = MYRIADS.map(([myriad]) => `(?:(?=\\d)${UNDER_MYRIAD}${myriad})?`).join("");
/** 大きい桁から順に並ぶものだけ。桁の語が一つも無い数は、ここでは読まない。 */
const MIXED = new RegExp(`^(?=\\d+[^\\d])${GROUPS}$`, "u");

/**
 * 算用数字と桁の語を続けて書いた数（2百、2万5千、3億1143万、7億9千2百万）を数にする。読めないものは undefined。
 * 「２ 十年間」のように番号と数量が並ぶ文でも読めてしまうので、数の範囲が決まっている所からだけ呼ぶ。
 */
export const parseMixedNumber = (text: string): number | undefined => {
  const parts = MIXED.exec(toHalfWidth(text).replace(/[,，]/gu, ""))?.slice(1);
  if (parts === undefined) return undefined;
  const weights = MYRIADS.flatMap(([, myriad]) => PLACES.map(([, place]) => myriad * place));
  return weights.reduce((total, weight, index) => total + Number(parts[index] ?? 0) * weight, 0);
};

/** 「二十二」「２」「2万5千」を数にする。相対の参照（前二項・前条第二項）と compare を core が読むときに使う。 */
export const writtenNumber = (text: string): number | undefined => parseJapaneseNumber(toHalfWidth(text)) ?? parseMixedNumber(text);
