import type { Lexicon } from "chaffjs/plugin";
import type { Morpheme } from "./counter-tsu.ts";

/**
 * 並立の「や」で終わる名詞を、辞書が一語の名詞として持っていることがある（学びや ＝ 学び舎）。「学びや成長の機会」は
 * 「学び や 成長」の並びなのに、一語に読むと「や」が消え、の の連なりが切れない。語彙表 fused-ya-noun に並べた語が
 * 助詞を挟まずに名詞か連用形の動詞（気づき）の前に立つときだけ、語幹の名詞と並立助詞の「や」の二語に直す。
 * 名詞の「学び舎」は後ろに助詞（学びやで・学びやを）か句読点が来るので、そのまま。
 */
export type FusedYaVocabulary = ReadonlySet<string>;

export const fusedYaVocabulary = (lexicons: Readonly<Record<string, Lexicon>>): FusedYaVocabulary =>
  new Set((lexicons["fused-ya-noun"] ?? []).map((entry) => entry.pattern));

const YA = "や";

const YA_READING = "ヤ";

const isContentNoun = (morpheme: Morpheme): boolean => morpheme.pos === "名詞" && !["非自立", "接尾"].includes(morpheme.pos_detail_1);

const isContinuativeVerb = (morpheme: Morpheme): boolean =>
  morpheme.pos === "動詞" && morpheme.pos_detail_1 === "自立" && morpheme.conjugated_form === "連用形";

const startsCoordinate = (morpheme: Morpheme | undefined): boolean => morpheme !== undefined && (isContentNoun(morpheme) || isContinuativeVerb(morpheme));

const stemReading = (reading: string | undefined): { reading?: string } =>
  reading?.endsWith(YA_READING) === true ? { reading: reading.slice(0, -YA_READING.length) } : {};

const stemNoun = (morpheme: Morpheme): Morpheme => {
  const stem = morpheme.surface_form.slice(0, -YA.length);
  return { surface_form: stem, pos: "名詞", pos_detail_1: "一般", pos_detail_2: "*", basic_form: stem, ...stemReading(morpheme.reading) };
};

const coordinatingYa = (): Morpheme => ({ surface_form: YA, pos: "助詞", pos_detail_1: "並立助詞", pos_detail_2: "*", basic_form: YA, reading: YA_READING });

const isFusedYa = (morpheme: Morpheme, vocabulary: FusedYaVocabulary): boolean =>
  morpheme.pos === "名詞" && morpheme.surface_form.endsWith(YA) && vocabulary.has(morpheme.surface_form);

/** 形態素の並びを受け取り、語彙表の「や」で終わる名詞が並びの前に立つものを、語幹の名詞と並立の「や」にした並びを返す。ほかの語はそのまま。 */
export const readFusedYa = (morphemes: readonly Morpheme[], vocabulary: FusedYaVocabulary): Morpheme[] =>
  morphemes.flatMap((morpheme, index) =>
    isFusedYa(morpheme, vocabulary) && startsCoordinate(morphemes[index + 1]) ? [stemNoun(morpheme), coordinatingYa()] : [morpheme],
  );
