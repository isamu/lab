import type { Lexicon } from "../plugin.ts";
import { wordsPattern } from "./number-pattern.ts";
import { FRAME_GAP, MARKS } from "./range-ends.ts";

/** What may stand between a mark and a number and is not seen, or seen as white space. */
export const MARKUP = /<[^<>]*>|\]\([^()]*\)|&#?\w+;|[*_~`[\]\\]/gu;
const BREAKS = /<br[^<>]*>/giu;
/** A wrapped line of a paragraph, also in a quote. An empty line ends the paragraph. */
const WRAP = /\r?\n[ \t]*(?:>[ \t]?)*(?!\s)/gu;
const BLOCK_END = /[\n|]/u;
const DIGIT = /[0-9０-９]/u;
const DIGIT_OR_MARK = /[0-9０-９.,．，]/u;
const CURRENCY = /[A-Z]{0,3}\p{Sc}?\s?$/u;

export type RangeWords = {
  readonly connectors: Lexicon;
  readonly frames: Lexicon;
  readonly magnitudes: Lexicon;
  /** 二, 万: a letter that is a number or a part of one. */
  readonly isNumeral: (character: string) => boolean;
};

/** The text before a tag as its reader sees it, back to the start of the cell or the paragraph. 2<br>万5千<br>円 is one number. */
const lineBefore = (source: string): string => {
  const text = source.split(BREAKS).map((part, index, parts) => (index === parts.length - 1 ? part.trim() : part.trimEnd()));
  return (text.join("").replace(WRAP, " ").split(BLOCK_END).at(-1) ?? "").replace(MARKUP, "").trimEnd();
};

/**
 * Whether the number a text ends with closes a range: the 3 of 2 to 3<br>days. What stands behind the tag counts both ends then,
 * so it is left as it is written. In 2025 we sold 2<br>million: a number further off is no other end.
 */
export const rangeCloser = ({ connectors, frames, magnitudes, isNumeral }: RangeWords): ((source: string) => boolean) => {
  const isNumber = (character: string): boolean => DIGIT.test(character) || isNumeral(character);
  const scale = magnitudes.length === 0 ? undefined : new RegExp(`(?:${wordsPattern(magnitudes.map((entry) => entry.pattern))})$`, "iu");
  const joined = new RegExp(`(?:${wordsPattern([...MARKS, ...connectors.map((entry) => entry.pattern)])})$`, "iu");
  const framed = frames.map((entry) => {
    const [lead = "", joint = ""] = entry.pattern.split(FRAME_GAP);
    return { lead: new RegExp(`(?:${wordsPattern([lead])})\\s`, "iu"), joint: new RegExp(`(?:${wordsPattern([joint])})$`, "iu") };
  });
  /** The text before a number with its magnitude and its currency, or undefined where it ends with none. */
  const withoutNumber = (text: string): string | undefined => {
    const digits = text.replace(scale ?? /$^/u, "").trimEnd();
    const isScaled = DIGIT.test(digits.slice(-1));
    const characters = (isScaled ? digits : text).split("");
    const last = characters.findLastIndex((character) => !DIGIT_OR_MARK.test(character) && !isNumeral(character));
    return characters.slice(last + 1).some(isNumber)
      ? characters
          .slice(0, last + 1)
          .join("")
          .replace(CURRENCY, "")
          .trimEnd()
      : undefined;
  };
  return (source) => {
    const before = withoutNumber(lineBefore(source));
    if (before === undefined) return false;
    const opening = joined.test(before) ? withoutNumber(before.replace(joined, "").trimEnd()) : undefined;
    if (opening !== undefined) return true;
    return framed.some(({ lead, joint }) => {
      const start = joint.test(before) ? withoutNumber(before.replace(joint, "").trimEnd()) : undefined;
      return start !== undefined && lead.test(`${start} `);
    });
  };
};
