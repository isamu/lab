import type { Lexicon } from "chaffjs/plugin";

/** 解析器が返す 1 語。pos は Penn Treebank。 */
type TaggedWord = { readonly value: string; readonly pos: string };

/** 文書のどこに書いてあるかを言う過去分詞と、その場所を始める語。どちらも語彙表から引く。 */
export type WhereToReadVocabulary = {
  readonly content: ReadonlySet<string>;
  readonly findable: ReadonlySet<string>;
  readonly places: ReadonlySet<string>;
};

const FINDABLE_GROUP = "findable";

const patternsOf = (lexicon: Lexicon | undefined, group: string | undefined): ReadonlySet<string> =>
  new Set((lexicon ?? []).filter((entry) => entry.group === group).map((entry) => entry.pattern.toLowerCase()));

export const whereToReadVocabulary = (lexicons: Readonly<Record<string, Lexicon>>): WhereToReadVocabulary => ({
  content: patternsOf(lexicons["where-to-read-participle"], undefined),
  findable: patternsOf(lexicons["where-to-read-participle"], FINDABLE_GROUP),
  places: patternsOf(lexicons["text-place"], undefined),
});

const PRESENT_BE = new Set(["is", "are"]);

const PERMISSION = new Set(["can", "may"]);

const wordAt = (tagged: readonly TaggedWord[], at: number): string => tagged[at]?.value.toLowerCase() ?? "";

const saysSo = (tagged: readonly TaggedWord[], be: number): boolean => PRESENT_BE.has(wordAt(tagged, be));

const canBe = (tagged: readonly TaggedWord[], be: number): boolean => wordAt(tagged, be) === "be" && PERMISSION.has(wordAt(tagged, be - 1));

/**
 * The steps are outlined in the handbook / More details can be found on our page のように、読み手がどこで読めるかを言う受動。
 * 日本語の「ガイドラインに記載されている」と同じで、誰かのした動作ではない。過去（was outlined in the meeting）は動作として残す。
 */
export const saysWhereToRead = (tagged: readonly TaggedWord[], be: number, at: number, vocabulary: WhereToReadVocabulary): boolean => {
  if (!vocabulary.places.has(wordAt(tagged, at + 1))) return false;
  const participle = wordAt(tagged, at);
  return (vocabulary.content.has(participle) && saysSo(tagged, be)) || (vocabulary.findable.has(participle) && canBe(tagged, be));
};
