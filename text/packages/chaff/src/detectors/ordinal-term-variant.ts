import type { Finding, Sentence } from "../plugin.ts";
import { kanjiValue } from "../enumeration-marks.ts";
import { oddSpellings } from "../spelling-variants.ts";
import { isWithinAny, quotedSpans } from "../quoted-span.ts";

// number-style-consistency: one term with an ordinal in it, written with kanji numerals in some places and Arabic ones in others
// (第一種金融商品取引業 and 第１種金融商品取引業者). The term is compared with its numeral evened out to its value. Pure.

/** 第, a numeral, and the kanji run after it: the counter and the word the numbered kind names (種金融商品取引業). */
const ORDINAL_TERM = /第([0-9０-９]{1,2}|[一二三四五六七八九十]{1,3})([一-鿿]+)/gu;
/** How many kanji after the numeral make a term's key: the counter and the start of the word it names (種金融). Fewer is a bare number (第１項). */
const KEY_KANJI = 3;
const FULLWIDTH_OFFSET = 0xfee0;
const ARABIC = /^[0-9０-９]+$/u;

const arabicValue = (numeral: string): number => Number(numeral.replace(/[０-９]/gu, (char) => String.fromCharCode(char.charCodeAt(0) - FULLWIDTH_OFFSET)));

const valueOf = (numeral: string): number | undefined => (ARABIC.test(numeral) ? arabicValue(numeral) : kanjiValue(numeral));

/** A numbered term as written: key is its value and the start of its word; spelling is kanji or Arabic (width is fullwidth-alnum's). */
type OrdinalTerm = {
  readonly key: string;
  readonly spelling: "kanji" | "arabic";
  readonly numeral: string;
  readonly word: string;
  readonly sentence: Sentence;
  readonly offset: number;
};

/** A term inside 「」 or 『』 is a cited title's, written the way the cited work writes it. */
const termsIn = (sentence: Sentence): OrdinalTerm[] => {
  const quoted = quotedSpans(sentence.text);
  return [...sentence.text.matchAll(ORDINAL_TERM)].flatMap((match) => {
    const [whole, numeral = "", word = ""] = match;
    const value = valueOf(numeral);
    if (value === undefined || [...word].length < KEY_KANJI) return [];
    if (isWithinAny(quoted, { start: match.index, end: match.index + whole.length })) return [];
    const key = `${String(value)}${[...word].slice(0, KEY_KANJI).join("")}`;
    const spelling = ARABIC.test(numeral) ? "arabic" : "kanji";
    return [{ key, spelling, numeral, word, sentence, offset: sentence.span.start + match.index }];
  });
};

const commonStart = (left: string, right: string): string => {
  const [a, b] = [[...left], [...right]];
  const differs = a.findIndex((char, index) => char !== b[index]);
  return a.slice(0, differs < 0 ? a.length : differs).join("");
};

/** The term as written and with the usual numeral, both cut to the part the two places share (第１種…業 of 第１種…業者). */
const shownPair = (term: OrdinalTerm, usual: OrdinalTerm): { written: string; usual: string } => {
  const word = commonStart(term.word, usual.word);
  return { written: `第${term.numeral}${word}`, usual: `第${usual.numeral}${word}` };
};

/** Numbered terms written with the kind of numeral the document uses less for that same term. */
export const ordinalTermVariants = (sentences: readonly Sentence[], limitPercent: number): Finding[] => {
  const terms = sentences.flatMap(termsIn);
  return oddSpellings(terms, limitPercent).flatMap((odd) => {
    const usual = terms.find((term) => term.key === odd.word.key && term.spelling === odd.usual);
    if (usual === undefined) return [];
    const finding: Finding = {
      rule: "number-style-consistency",
      severity: "info",
      line: 0,
      column: 0,
      quote: odd.word.sentence.text.trim(),
      values: { ...shownPair(odd.word, usual), count: odd.count, of: odd.of, limit: limitPercent, offset: odd.word.offset },
      variant: "term",
    };
    return [finding];
  });
};
