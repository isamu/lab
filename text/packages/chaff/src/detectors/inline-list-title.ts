// The titles a bullet set inside a line opens (· Knock at the Gate · Salute to Courage, o Harbour Lights Show): a list a
// conversion ran together into one line, each item naming a programme, a mark or a property. Pure.
import type { Token } from "../plugin.ts";

/** A capitalised run of a sentence, as [start, end) token indexes. */
export type TitleRun = { readonly start: number; readonly end: number };

/** Whether two tokens stand next to each other inside one run. */
export type Near = (left: Token, right: Token) => boolean;

/** Bullets set inside a line, where a conversion ran a list's items together; o is a word processor's second-level bullet. */
const INLINE_BULLETS = new Set(["·", "•", "▪", "◦", "‣", "o"]);
/** Function words a title keeps in lower case (Knock on the Door, Salute to Courage), by their part of speech. */
const TITLE_SMALL_POS = new Set(["ADP", "DET", "PART", "CCONJ"]);
/** Small words between two runs of one title (Knock at the Gate). */
const MAX_TITLE_SMALL_WORDS = 2;
const LOWER_WORD = /^\p{Ll}+$/u;

const isTitleSmallWord = (token: Token): boolean => TITLE_SMALL_POS.has(token.pos) && LOWER_WORD.test(token.surface);

/** Every token is present and stands near the one before it. */
const chained = (tokens: readonly (Token | undefined)[], near: Near): boolean =>
  tokens.every((token, index) => {
    const previous = tokens[index - 1];
    return token !== undefined && (index === 0 || (previous !== undefined && near(previous, token)));
  });

/**
 * The starts of the runs that make the title an inline bullet opens: the run right after the bullet, and each run after
 * one of them past one or two lower-case function words. isWord says a token is a word of a name (a capitalised word).
 */
export const itemTitles = (tokens: readonly Token[], runs: readonly TitleRun[], near: Near, isWord: (token: Token | undefined) => boolean): Set<number> =>
  runs.reduce((titles, run, at) => {
    const bullet = tokens[run.start - 1];
    if (bullet !== undefined && INLINE_BULLETS.has(bullet.surface) && isWord(tokens[run.start])) return new Set([...titles, run.start]);
    const before = runs[at - 1];
    if (before === undefined || !titles.has(before.start)) return titles;
    const between = tokens.slice(before.end, run.start);
    const small = between.length > 0 && between.length <= MAX_TITLE_SMALL_WORDS && between.every(isTitleSmallWord);
    return small && chained([tokens[before.end - 1], ...between, tokens[run.start]], near) ? new Set([...titles, run.start]) : titles;
  }, new Set<number>());
