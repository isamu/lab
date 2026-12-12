import type { Lexicon } from "chaffjs/plugin";

/** 解析器が返す 1 語。pos は Penn Treebank。 */
type TaggedWord = { readonly value: string; readonly pos: string };

/** 語彙が引ける品詞の並び（語 → Penn Treebank）。先頭が一番よく使う読み。 */
type Vocabulary = (word: string) => readonly string[] | undefined;

/** 比べの句を始める過去分詞（compared with）。語の並びで持つ。 */
export const comparisonPhrases = (lexicons: Readonly<Record<string, Lexicon>>): readonly (readonly string[])[] =>
  (lexicons["comparison-participle"] ?? [])
    .map((entry) =>
      entry.pattern
        .toLowerCase()
        .split(" ")
        .filter((word) => word !== ""),
    )
    .filter((words) => words.length > 0);

const ADVERB_TAG = new Set(["RB", "RBR", "RBS"]);
const ADJECTIVE_TAG = new Set(["JJ", "JJR", "JJS"]);

const wordAt = (tagged: readonly TaggedWord[], at: number): string | undefined => tagged[at]?.value.toLowerCase();

/** 解析器が副詞と付けたが、語彙の一番の読みは形容詞の語（flat、steady、lower）。be の後なら be の述語。 */
const adjectiveReadAsAdverb = (word: TaggedWord | undefined, vocabulary: Vocabulary): boolean =>
  word !== undefined && ADVERB_TAG.has(word.pos) && ADJECTIVE_TAG.has(vocabulary(word.value.toLowerCase())?.[0] ?? "");

/**
 * 述語の形容詞の後ろで比べの句を始める過去分詞（was roughly flat compared with Q2）。be は形容詞の述語で、分詞の受動ではない。
 * be のすぐ後（were compared with the baseline）、副詞を挟んだだけ（were then compared）なら受動のまま。
 */
export const opensComparison = (tagged: readonly TaggedWord[], at: number, phrases: readonly (readonly string[])[], vocabulary: Vocabulary): boolean =>
  phrases.some((phrase) => phrase.every((word, offset) => wordAt(tagged, at + offset) === word)) && adjectiveReadAsAdverb(tagged[at - 1], vocabulary);

/** 仮定の節を始める語。whether や when は入れない。起きたことを言う節にもなる。 */
const CONDITIONAL = new Set(["if", "unless"]);

/** 節の切れ目。If you have questions, the report was sent. の受動は主節にある。 */
const CLAUSE_BREAK_TAG = new Set([",", ":", "."]);

/**
 * be が if / unless の節の中にあるか。仮定の節の受動（If payment has been sent, …）は起きたことではなく前提で、
 * 隠れた動作主を問う文ではない。日本語の「〜されれば」と同じ判断。節の切れ目より前は見ない。
 */
export const inConditionalClause = (tagged: readonly TaggedWord[], be: number): boolean => {
  const before = tagged.slice(0, Math.max(0, be));
  const lastBreak = before.findLastIndex((word) => CLAUSE_BREAK_TAG.has(word.pos));
  return before.slice(lastBreak + 1).some((word) => CONDITIONAL.has(word.value.toLowerCase()));
};
