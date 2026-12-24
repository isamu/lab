import { spansOfType } from "../markdown-read.ts";
import type { MarkdownNode } from "../markdown-node.ts";
import type { Lexicon, Span, StructurePatterns } from "../plugin.ts";
import { GAP, LABEL_GAP, matchAt, wordsPattern } from "./number-pattern.ts";

const BREAK_TAG = /^<br\s*\/?>$/iu;
const BREAKS = /<br[^<>]*>/giu;
const GAPS = /\s+/gu;
/** What may stand between a mark and a number and is not seen, or seen as white space. */
const MARKUP = /<[^<>]*>|\]\([^()]*\)|&#?\w+;|[*_~`[\]\\]/gu;
const LETTER = /^\p{Lo}$/u;
const DIGIT = /[0-9０-９]/u;
const REACH = 24;
/** Room for the address of a link inside a pair of numbers. */
const REACH_PAIR = 256;
const MYRIAD = 10_000;
/** What stands before the next number is no unit of the one before: the minutes of minutes: 30, the USD of USD 30, 人数 5. */
const LABEL = /^\p{L}[^\n:：<|0-9０-９]*[:：]/u;
const BEFORE_NUMBER = new RegExp(`^(?:\\p{L}+|\\p{Sc})${LABEL_GAP}*[0-9０-９]`, "u");
const isOfNext = (text: string): boolean => LABEL.test(text) || BEFORE_NUMBER.test(text.replace(BREAKS, " "));
/** 万博, 万が一 and Million Dollar Baby: a word behind the tag. 万世帯 and million tickets go on the number. */
const CAPITALS = /^\p{Lu}\p{L}*\s+\p{Lu}/u;
const LETTER_NEXT = /^\p{L}/u;
const IDEOGRAPH = /^\p{Script=Han}/u;
/** 円安 and 人件費 are other words than 円 and 人. */
const WORD_ON = /^[\p{Script=Han}\p{Script=Katakana}]/u;
/** How near a number before this one may be the other end of a range: 2 to 3<br>days, between 2 and 3<br>days. */
const REACH_RANGE = 16;
const DIGIT_OR_MARK = /[0-9０-９.,．，]/u;
/** The end of the cell or the sentence. In 2<br>人が足りない and 2<br>円・ドル相場 the 2 may be a rank, and the rest the reason. */
const PHRASE_END = /^\s*(?:$|[。.!?！？)）」』】|<]|[,;]\s)/u;
const PADDING = /[ \t\u3000]/u;

/** A tag with the white space around it on its line. */
const padded = (source: string, tag: Span): Span => {
  const before = source.slice(Math.max(0, tag.start - REACH), tag.start);
  const after = source.slice(tag.end, tag.end + REACH);
  const width = (characters: readonly string[]): number => {
    const first = characters.findIndex((character) => !PADDING.test(character));
    return first === -1 ? characters.length : first;
  };
  return { start: tag.start - width(before.split("").toReversed()), end: tag.end + width(after.split("")) };
};

/** The tags inside one amount, and what each hides with the white space around it: all but one character, read as a space. */
export type AmountBreak = { readonly tag: Span; readonly unseen: Span };

export type BreakInput = {
  readonly root: MarkdownNode | undefined;
  readonly source: string;
  readonly structure: StructurePatterns | undefined;
  /** 万 and million. */
  readonly magnitudes: Lexicon;
  /** 万人 for everyone: a word by itself, so 2<br>万人 may be a rank and its reason. */
  readonly magnitudeWords: Lexicon;
  /** 、 of 2、3万. */
  readonly approximateMarks: Lexicon;
  /** The currencies an amount goes on with behind its digits: 円, dollars. */
  readonly currencyWords: Lexicon;
  /** 以上 and 程度, which go on after a unit. */
  readonly unitSuffixes: Lexicon;
  /** How long the unit is that a word list knows at the start of a text (GB, 世帯), or 0. */
  readonly unitLength: (text: string) => number;
};

/** How long the word of a list at the start of a text is, or 0. */
const lengthOf = (words: Lexicon, flags: string): ((text: string) => number) => {
  const pattern = words.length === 0 ? undefined : new RegExp(`(?:${wordsPattern(words.map((entry) => entry.pattern))})`, flags);
  return (text) => (pattern === undefined ? 0 : (matchAt(pattern, text, 0)?.[0].length ?? 0));
};

type UnitLengths = Pick<BreakInput, "structure" | "unitLength"> & { readonly currencyLength: (text: string) => number };
/** How long the unit or the currency at the start of a text is, or 0. One is a number for any unit, and "1" before digits would make another number. */
const wholeUnitReader = ({ structure, unitLength, currencyLength }: UnitLengths): ((text: string) => number) => {
  const readLength = (text: string, one: string): number => {
    const found = structure?.quantities(`${one}${text}`)[0];
    return found?.start === 0 ? found.end - one.length : 0;
  };
  return (text) => Math.max(currencyLength(text), DIGIT.test(text.slice(0, 1)) ? 0 : Math.max(unitLength(text), readLength(text, "1 "), readLength(text, "1")));
};

type MagnitudeInput = UnitLengths & Pick<BreakInput, "magnitudeWords"> & { readonly magnitudeLength: (text: string) => number };
/** Whether a text goes on a number with a magnitude: 万世帯, not 万年筆. */
const magnitudeStart = ({ structure, magnitudeWords, unitLength, currencyLength, magnitudeLength }: MagnitudeInput): ((text: string) => boolean) => {
  const ownLength = lengthOf(magnitudeWords, "uy");
  return (text) => {
    const length = magnitudeLength(text);
    if (length === 0 || CAPITALS.test(text) || ownLength(text) > 0) return false;
    const rest = text.slice(length);
    // 万年筆: the 年 the structure reader takes for a unit goes on into another word.
    const unitEnd = structure?.quantities(`1${rest}`)[0];
    const isWholeUnit = unitEnd?.start === 0 && !IDEOGRAPH.test(rest.slice(unitEnd.end - 1));
    return !LETTER_NEXT.test(rest) || currencyLength(rest) > 0 || unitLength(rest) > 0 || isWholeUnit;
  };
};

/** Whether another number stands right before the last one. The units of a range over a break are left as they are written. */
const hasNumberNear = (isMagnitude: (character: string) => boolean, scaled: RegExp | undefined, written: string): boolean => {
  // 2<br>万5千<br>円 is one number.
  const text = written
    .split(BREAKS)
    .map((part) => part.trim())
    .join("");
  const line = (text.split(/[\n|。]/u).at(-1) ?? "").replace(MARKUP, " ").trimEnd();
  const word = scaled?.exec(line) ?? null;
  const characters = (word === null ? line : line.slice(0, word.index + 1)).split("");
  const last = characters.findLastIndex((character) => !DIGIT_OR_MARK.test(character) && !isMagnitude(character));
  return characters.slice(Math.max(0, last + 1 - REACH_RANGE), last + 1).some((character) => DIGIT.test(character) || isMagnitude(character));
};

/**
 * The `<br>` tags inside one amount, which narrow table cells are full of: 2万5千<br>円, 2<br>million, 25,000<br>人. Digits
 * behind digits are two numbers. 2万<br>5千円 may be two entries of a
 * table, so a number behind the tag stays its own.
 */
export const amountBreaks = ({
  root,
  source,
  structure,
  magnitudes,
  magnitudeWords,
  approximateMarks,
  currencyWords,
  unitSuffixes,
  unitLength,
}: BreakInput): readonly AmountBreak[] => {
  if (root === undefined) return [];
  const suffixLength = lengthOf(unitSuffixes, "uy");
  const [magnitudeLength, currencyLength] = [lengthOf(magnitudes, "iuy"), lengthOf(currencyWords, "uy")];
  const scaled = magnitudes.length === 0 ? undefined : new RegExp(`[0-9０-９]${GAP}(?:${wordsPattern(magnitudes.map((entry) => entry.pattern))})$`, "iu");
  // 2、3<br>万円 and 2、3万<br>円: it is not sure that the 2 is 2万 too, so no such pair is read as an amount.
  const inPair =
    approximateMarks.length === 0
      ? undefined
      : new RegExp(`[0-9０-９]\\s*(?:${wordsPattern(approximateMarks.map((entry) => entry.pattern))})\\s*[0-9０-９]+(\\P{Nd}?)$`, "u");
  const isOpenPair = (before: string, after: string): boolean => {
    const found = inPair?.exec(before.replace(MARKUP, "").trimEnd()) ?? null;
    return found !== null && (found[1] !== "" || magnitudeLength(after) > 0);
  };
  const isMagnitude = (character: string): boolean => LETTER.test(character) && structure?.number?.(character) !== undefined;
  const wholeUnitLength = wholeUnitReader({ structure, unitLength, currencyLength });
  const startsMagnitude = magnitudeStart({ structure, magnitudeWords, unitLength, currencyLength, magnitudeLength });
  const startsUnit = (text: string, isAmount: boolean): boolean => {
    const length = wholeUnitLength(text);
    const rest = text.slice(length);
    return length > 0 && !isOfNext(text) && (isAmount ? !WORD_ON.test(rest) || suffixLength(rest) > 0 : PHRASE_END.test(rest));
  };
  // 千円 is an amount by itself; 万円 is not.
  const startsNumber = (text: string): boolean => {
    const first = text.slice(0, 1);
    return DIGIT.test(first) || (LETTER.test(first) && (structure?.number?.(first) ?? MYRIAD) < MYRIAD);
  };
  const isAmount = (before: string): boolean => (isMagnitude(before.slice(-1)) && DIGIT.test(before)) || scaled?.test(before) === true;
  const isInside = (tag: Span): boolean => {
    if (!BREAK_TAG.test(source.slice(tag.start, tag.end))) return false;
    // The tag before this one may stand in the same amount: 2<br>million<br>euros.
    const before = source
      .slice(Math.max(0, tag.start - REACH), tag.start)
      .replace(BREAKS, " ")
      .replace(GAPS, " ")
      .trimEnd();
    const after = source.slice(tag.end, tag.end + REACH).trimStart();
    if (hasNumberNear(isMagnitude, scaled, source.slice(Math.max(0, tag.start - REACH_PAIR), tag.start))) return false;
    if (startsNumber(after) || isOpenPair(source.slice(Math.max(0, tag.start - REACH_PAIR), tag.start), after)) return false;
    if (magnitudeLength(after) > 0) return startsMagnitude(after) && (DIGIT.test(before.slice(-1)) || isAmount(before));
    return (DIGIT.test(before.slice(-1)) || isAmount(before)) && startsUnit(after, isAmount(before));
  };
  return spansOfType(root, "html")
    .filter(isInside)
    .map((tag) => {
      const { start, end } = padded(source, tag);
      return { tag, unseen: { start: start + 1, end } };
    });
};
