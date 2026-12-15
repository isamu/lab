/** 解析器が返す 1 語。pos は Penn Treebank。 */
type TaggedWord = { readonly value: string; readonly pos: string; readonly lemma?: string };

const CONTRACTED_S = new Set(["'s", "’s"]);

/** 過去分詞のすぐ後で目的語になる語。代名詞（me / them）と所有の語（his team）は、is の受動の後にはまず来ない。 */
const OBJECT_TAG = new Set(["PRP", "PRP$"]);

const isBeen = (word: TaggedWord | undefined): boolean => word?.value.toLowerCase() === "been";

/**
 * 解析器は 's をいつも be と読む。he's told me / he's been told の 's は has で、完了形は受動ではない。
 * 後ろに目的語が続くか、過去分詞が been のときだけ has と言える。冠詞が続く He's given a script は is の受動にも読めるので決めない。
 */
export const readsAsPerfect = (tagged: readonly TaggedWord[], be: number, participle: number): boolean => {
  if (!CONTRACTED_S.has(tagged[be]?.value ?? "")) return false;
  const word = tagged[participle];
  if (word === undefined) return false;
  return isBeen(word) || OBJECT_TAG.has(tagged[participle + 1]?.pos ?? "");
};
