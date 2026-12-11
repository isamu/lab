import { escapeRegExp } from "./orthography.ts";
import type { BulletList, Span } from "./plugin.ts";
import { joined, linesAbove, type TextBlock } from "./text-above.ts";

/**
 * 箇条書きのすぐ前の文が予告した数（以下の3点、the following three steps）と、箇条書きのいちばん外側の項目の数。
 * 予告と読むのは、文の最後の一文に数がちょうど一つあり、先を指す語がその前にあるか文がコロンで終わるときだけ。
 * 言語の知識（先を指す語、漢数字や数の語、数える語、数を目安や順番にする語）は語彙表から受け取る。
 */
export type CountWords = {
  /** 以下の、次の、following。 */
  readonly anchors: readonly string[];
  /** 数を字で書いたもの。一から順に並べる。 */
  readonly numbers: readonly string[];
  /** 数のすぐ後ろで並べるものを数える語。点、つ、steps。 */
  readonly counters: readonly string[];
  /** 数える語と、それが何の種類かを言う語までの枠（kinds of、つの種類）。枠の中の of は「two of the following」の of ではない。 */
  readonly frames: readonly string[];
  /** 数のすぐ前にあると予告でなくなる語（約、第、at least）。 */
  readonly hedgesBefore: readonly string[];
  /** 数か数える語のすぐ後ろにあると予告でなくなる語（以上、目、or more）。 */
  readonly hedgesAfter: readonly string[];
  /** 数と合わせて、その一行だけで下の並びの数を言う見出しの語（3行要約、three-line summary）。 */
  readonly titles: readonly string[];
};

export type CountMismatch = { readonly offset: number; readonly phrase: string; readonly announced: number; readonly listed: number };

/** counted: 数える語が付いている（3点）。付いていない数（the following two:）は、先を指す語のすぐ後ろでだけ予告に読む。 */
/** noun: the number counts a noun of its own (4地域, four regions), read only right after a word pointing ahead. */
type Phrase = {
  readonly start: number;
  readonly numberEnd: number;
  readonly end: number;
  readonly announced: number;
  readonly counted: boolean;
  readonly noun: boolean;
};

/** 予告の文の外側。見出し、表、引用、コードの囲みの行は、すぐ下の箇条書きを予告する文ではない。 */
const NOT_A_LEAD = /^[ \t]*(?:#|\||>|```|~~~)/u;

/** 箇条書きのすぐ前の塊。見出し・表・引用・コードの囲みなら undefined。 */
const leadBefore = (source: string, listStart: number): TextBlock | undefined => {
  const lines = linesAbove(source, listStart);
  return lines.some((line) => NOT_A_LEAD.test(line.text)) ? undefined : joined(source, lines);
};

/** 文の終わり。英語の「.」は後ろが空白のときだけ（3.5 や e.g. の途中で切らない）。 */
const SENTENCE_END = /[。！？!?]|\.(?=\s)/gu;

/** 塊の最後の一文の始まり（塊の中の位置）。 */
const lastSentenceStart = (text: string): number => {
  const body = text.trimEnd();
  const ends = [...body.matchAll(SENTENCE_END)].map((match) => match.index + match[0].length).filter((end) => end < body.length);
  return ends.at(-1) ?? 0;
};

export const alternation = (words: readonly string[]): string =>
  words
    .toSorted((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join("|");

/**
 * Any noun a number counts, read only right after a word pointing ahead (次の4地域, the following four regions): an English
 * plural, or a run of kanji or katakana that are no numerals. Group 3; a span of time there (次の3日間, three days) is left to count-hedge.
 */
const nounPattern = (numberChars: string): string => {
  const letter = numberChars === "" ? String.raw`[\p{sc=Han}\p{sc=Katakana}ー]` : String.raw`(?![${numberChars}])[\p{sc=Han}\p{sc=Katakana}ー]`;
  return String.raw`([ \t]\p{Ll}{3,}s(?![A-Za-z])|(?:${letter})+)`;
};

/**
 * 数と、それが数えるもの。数の前が数字・英字・数の字なら数の途中（十三、23、eleven の中）。数字と点のすぐ後ろの数字は、
 * 条の番号や小数の続き（7.1、3.5）で、それだけでは数ではない。
 * 英語は数と数える語の間に語を二つまで置ける（three key steps）。数える語が無くても、文がコロンで終わる直前の数（the following two:）と、
 * その後ろに語が一つだけある数（the following three documents:）は数に読む。どちらも先を指す語のすぐ後ろでだけ予告になる（pointsAhead）。
 */
const phrasePattern = (words: CountWords): RegExp => {
  const numberChars = escapeRegExp([...new Set(words.numbers.join(""))].join(""));
  const numbers = words.numbers.length === 0 ? "\\p{Nd}+" : `\\p{Nd}+|${alternation(words.numbers)}`;
  const counted = `[ \\t\\u00a0]?(?:\\p{Ll}[\\p{Ll}-]*[ \\t]){0,2}(${alternation([...words.frames, ...words.counters])})(?![A-Za-z])`;
  const uncounted = String.raw`(?:[ \t]\p{Ll}[\p{Ll}-]*)?(?=[ \t]?[:：][ \t]*$)`;
  return new RegExp(`(?<![\\p{N}A-Za-z${numberChars}])(?<!\\p{Nd}[.．])(${numbers})(?:${counted}|${uncounted}|${nounPattern(numberChars)})`, "giu");
};

export const valueOf = (written: string, numbers: readonly string[]): number => {
  const digits = Number(written.normalize("NFKC"));
  if (!Number.isNaN(digits)) return digits;
  return numbers.findIndex((number) => number.toLowerCase() === written.toLowerCase()) + 1;
};

const LATIN_LETTER = /[A-Za-z]/u;
const isLatin = (char: string | undefined): boolean => LATIN_LETTER.test(char ?? "");

/** 英語の語は語の切れ目で照らす（over が moreover に当たらない）。日本語の語は字面どおり。 */
const endsWithWord = (text: string, word: string): boolean => text.endsWith(word) && !(isLatin(word[0]) && isLatin(text.at(-word.length - 1)));

const startsWithWord = (text: string, word: string): boolean => text.startsWith(word) && !(isLatin(word.at(-1)) && isLatin(text[word.length]));

const isHedged = (sentence: string, phrase: Phrase, words: CountWords): boolean => {
  const before = sentence.slice(0, phrase.start).trimEnd().toLowerCase();
  const ends = phrase.noun ? [phrase.numberEnd] : [phrase.numberEnd, phrase.end];
  const afters = ends.map((end) => sentence.slice(end).trimStart().toLowerCase());
  return (
    words.hedgesBefore.some((hedge) => endsWithWord(before, hedge.toLowerCase())) ||
    words.hedgesAfter.some((hedge) => afters.some((after) => startsWithWord(after, hedge.toLowerCase())))
  );
};

const COLON_END = /[:：][ \t]*$/u;

/**
 * 数字か、語の切れ目で区切った英語の数の語（two）。英字や点に続く数字は版や名前の一部（v2、1.2）なので数えない。
 * 漢数字は「一緒」「一般」の中にもあるので数えない。
 */
const numberPattern = (words: CountWords): RegExp => {
  const latin = words.numbers.filter((number) => isLatin(number[0]));
  const digits = String.raw`(?<![A-Za-z.])\p{Nd}`;
  return new RegExp(latin.length === 0 ? digits : `${digits}|(?<![A-Za-z])(?:${alternation(latin)})(?![A-Za-z])`, "iu");
};

/**
 * 予告の塊が一行で、数と見出しの語だけ（3行要約、**Three-line summary:**）。前後でそろった強調の印と終わりのコロンは許す。
 * 文の中の「3行要約を書いた」は予告でない。
 */
const titlePattern = (words: CountWords): RegExp | undefined => {
  if (words.titles.length === 0) return undefined;
  const numbers = words.numbers.length === 0 ? "\\p{Nd}+" : `\\p{Nd}+|${alternation(words.numbers)}`;
  return new RegExp(`^([ \\t]*(\\*\\*|__|\\*|_)?)((${numbers})[ \\t]?(?:${alternation(words.titles)}))\\2[ \\t]*[:：]?[ \\t]*$`, "iu");
};

type Patterns = { readonly phrase: RegExp; readonly number: RegExp; readonly title: RegExp | undefined };

/**
 * 数える語の無い数は、先を指す語のすぐ後ろでだけ（the following two:）。「under $75:」の金額を数に読まない。
 * 先を指す語が無く、終わりのコロンだけが予告なら、コロンが渡すのはその手前のいちばん近い数。数の後ろにまだ数があれば
 * （「1 つのページにまとめていましたが、2 ページに分けました:」）、その数は予告の数ではない。
 */
const pointsAhead = (sentence: string, phrase: Phrase, anchors: readonly string[], number: RegExp): boolean => {
  const before = sentence.slice(0, phrase.start).toLowerCase();
  const lowered = anchors.map((anchor) => anchor.toLowerCase());
  if (!phrase.counted) return lowered.some((anchor) => endsWithWord(before.trimEnd(), anchor));
  if (lowered.some((anchor) => before.includes(anchor))) return true;
  const after = sentence.slice(phrase.end);
  return COLON_END.test(sentence.trimEnd()) && !number.test(after) && !inEarlierClause(after.toLowerCase(), lowered);
};

/** 句切りの読点やコンマ。「3点、以下の」の読点は数のすぐ後ろで、手前に語が無いので、数を前の節に閉じ込めない。 */
const CLAUSE_MARK = /[、，,]/u;
const WRITTEN = /\S/u;

/** 読点やコンマのどれかの手前（一つ前の読点から）に語がある。 */
const hasClauseBreak = (text: string): boolean =>
  text
    .split(CLAUSE_MARK)
    .slice(0, -1)
    .some((part) => WRITTEN.test(part));

/**
 * 数の後ろに先を指す語があり、その手前で一度節が切れる（二人に聞いて分かった、困っていたことは以下のとおり）。
 * 先を指す語が予告するのは後ろの節の語で、前の節の数（聞いた人数）は並べるものの数ではない。
 */
const inEarlierClause = (after: string, anchors: readonly string[]): boolean => {
  const anchorAt = Math.min(...anchors.map((anchor) => after.indexOf(anchor)).filter((at) => at >= 0));
  return Number.isFinite(anchorAt) && hasClauseBreak(after.slice(0, anchorAt));
};

/**
 * 最後の一文の予告。数がちょうど一つで、目安や順番でなく、先を指しているときだけ。数える語の無い数に語が続くもの
 * （2 weeks:）は、先を指す語のすぐ後ろでなければ数に数えない（within 2 weeks: は期限で、予告の数を消さない）。
 */
/** 漢字の数の後ろの漢字は語の一部（一方、一覧）、名詞の後ろにすぐ数が続けば番号の並び（1及び2）で、どちらも数ではない。 */
const countsANoun = (sentence: string, phrase: { start: number; numberEnd: number; end: number }): boolean => {
  const kanjiNoun = !/^[ \t]/u.test(sentence.slice(phrase.numberEnd, phrase.end));
  if (kanjiNoun && !/^\p{Nd}+$/u.test(sentence.slice(phrase.start, phrase.numberEnd))) return false;
  return !/^\p{sc=Hiragana}{0,2}\p{Nd}/u.test(sentence.slice(phrase.end));
};

const announcedIn = (sentence: string, words: CountWords, patterns: Patterns): Phrase | undefined => {
  const phrases = [...sentence.matchAll(patterns.phrase)]
    .map((match) => ({
      start: match.index,
      numberEnd: match.index + (match[1] ?? "").length,
      end: match.index + match[0].length,
      announced: valueOf(match[1] ?? "", words.numbers),
      counted: match[2] !== undefined,
      noun: match[3] !== undefined,
    }))
    .filter((phrase) => phrase.counted || phrase.end === phrase.numberEnd || pointsAhead(sentence, phrase, words.anchors, patterns.number))
    .filter((phrase) => !phrase.noun || countsANoun(sentence, phrase));
  const only = phrases.length === 1 ? phrases[0] : undefined;
  if (only === undefined || only.announced < 1 || isHedged(sentence, only, words)) return undefined;
  return pointsAhead(sentence, only, words.anchors, patterns.number) ? only : undefined;
};

/** 位置から空白と改行を読み飛ばした先。 */
const pastSpace = (source: string, at: number): number => {
  const filled = /[^ \t\r\n]/gu;
  filled.lastIndex = at;
  return filled.exec(source)?.index ?? source.length;
};

/** 箇条書きの終わり（後ろの空白を読み飛ばした先）と始まり。空白だけを挟んで続く二つの箇条書きは、終わりと始まりが同じ位置になる。 */
type Neighbours = { readonly ends: ReadonlySet<number>; readonly starts: ReadonlySet<number> };

const neighboursOf = (source: string, lists: readonly BulletList[]): Neighbours => ({
  ends: new Set(lists.map((list) => pastSpace(source, list.span.end))),
  starts: new Set(lists.map((list) => list.span.start)),
});

/** 空白だけを挟んで前か後ろに別の箇条書きが続く。印が変わって二つに割れた一つの並びかもしれず、数を決められない。 */
const hasNeighbour = (source: string, list: Span, neighbours: Neighbours): boolean =>
  neighbours.ends.has(list.start) || neighbours.starts.has(pastSpace(source, list.end));

/**
 * 分類した箇条書き（「- **実運用**: CLI / Telegram」）の行は、ラベルの後ろに項目を区切って並べる。予告の数は区切った項目の数かもしれない。
 * 区切りは斜線だけ。読点とコンマは項目の説明の文の中にも書くので（「UI: rename the button to Save, continue」）区切りに数えない。
 * 行内のコードの中の斜線（`a/b`）も数えない。
 */
const CATEGORY_ITEM = /^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+[^:：\n]{1,40}[:：][ \t]*(?<members>\S[^\n]*)/u;
const MEMBER_SEPARATOR = /[/／]/u;
const INLINE_CODE = /`[^`\n]*`/gu;

const membersOf = (item: string): number | undefined =>
  CATEGORY_ITEM.exec(item)
    ?.groups?.["members"]?.replace(INLINE_CODE, "code")
    .split(MEMBER_SEPARATOR)
    .filter((member) => member.trim() !== "").length;

/** どの行も分類の形なら、区切って並べた項目の数の和。一行でも違えば undefined。 */
const categorisedCount = (source: string, list: BulletList): number | undefined => {
  const counts = list.itemSpans.map((item) => membersOf(source.slice(item.start, item.end)));
  return counts.every((count) => count !== undefined) ? counts.reduce<number>((sum, count) => sum + (count ?? 0), 0) : undefined;
};

/** 予告の数が、行の数か、分類した行に並べた項目の数に合う。 */
const matchesList = (announced: number, source: string, list: BulletList): boolean =>
  announced === list.items.length || announced === categorisedCount(source, list);

type Context = { readonly source: string; readonly words: CountWords; readonly patterns: Patterns; readonly neighbours: Neighbours };

/** 予告の塊のどこに、何と書いて、いくつと言ったか。 */
type Announcement = { readonly start: number; readonly phrase: string; readonly announced: number };

/** 最後の一文の予告（以下の3点）か、塊が見出しの語句だけの予告（3行要約）。 */
const announcementIn = (lead: string, words: CountWords, patterns: Patterns): Announcement | undefined => {
  const sentenceStart = lastSentenceStart(lead);
  const sentence = lead.slice(sentenceStart);
  const phrase = announcedIn(sentence, words, patterns);
  if (phrase !== undefined)
    return { start: sentenceStart + phrase.start, phrase: sentence.slice(phrase.start, phrase.end).trim(), announced: phrase.announced };
  const title = patterns.title?.exec(lead);
  const written = title?.[3];
  if (title === null || title === undefined || written === undefined) return undefined;
  const announced = valueOf(title[4] ?? "", words.numbers);
  return announced < 1 ? undefined : { start: (title[1] ?? "").length, phrase: written, announced };
};

const mismatchOf = ({ source, words, patterns, neighbours }: Context, list: BulletList): CountMismatch[] => {
  if (hasNeighbour(source, list.span, neighbours)) return [];
  const lead = leadBefore(source, list.span.start);
  if (lead === undefined) return [];
  const announcement = announcementIn(lead.text, words, patterns);
  if (announcement === undefined || matchesList(announcement.announced, source, list)) return [];
  return [{ offset: lead.start + announcement.start, phrase: announcement.phrase, announced: announcement.announced, listed: list.items.length }];
};

export const announcedCountMismatches = (source: string, lists: readonly BulletList[], words: CountWords): CountMismatch[] => {
  if (words.counters.length === 0) return [];
  const patterns = { phrase: phrasePattern(words), number: numberPattern(words), title: titlePattern(words) };
  const context = { source, words, patterns, neighbours: neighboursOf(source, lists) };
  return lists.flatMap((list) => mismatchOf(context, list));
};
