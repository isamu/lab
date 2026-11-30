import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { firedRules, namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { endingOf, endingRuns } from "../packages/chaff/src/detectors/clause-shape.ts";
import { beatsOf, closingPhraseOf } from "../packages/chaff/src/detectors/ending-refrain.ts";

// 文の形を語から読む rule（repeated-sentence-ending, tari-unpaired, adverb-without-negation, yori-as-from,
// colloquial-opener）。例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (rule: string, source: string, level: "strict" | "normal" = "normal", genre = "business/report"): readonly string[] =>
  namedRuleRun(rule, source, ja, "a.md", genre, level).findings;

describe("endingOf: 文末の形", () => {
  const endings = (text: string): (string | undefined)[] => buildDocument("a.md", text, ja).sentences.map(endingOf);

  it("名詞の後は助動詞だけ、動詞はその形ごと", () => {
    assert.deepEqual(endings("必要です。重要です。確認しました。設定しました。と思います。"), ["です", "です", "しました", "しました", "思います"]);
  });

  it("助動詞で終わらない文は比べない", () => {
    assert.deepEqual(endings("手順の確認。資料を読む。"), [undefined, undefined]);
  });

  it("閉じ括弧と句点の前で見る", () => {
    assert.deepEqual(endings("「必要です。」"), ["です"]);
  });
});

describe("repeated-sentence-ending", () => {
  const RULE = "repeated-sentence-ending";

  it("同じ文末が三文続けば指し、二文なら指さない", () => {
    assert.deepEqual(findingsOf(RULE, "この機能は必要です。設定も簡単です。費用も無料です。\n"), ["「〜です」で終わる文が 3 文続いています（2 文まで）"]);
    assert.deepEqual(findingsOf(RULE, "この機能は必要です。設定も簡単です。\n"), []);
  });

  it("動詞が違えば別の文末", () => {
    assert.deepEqual(findingsOf(RULE, "資料を読みました。手順を書きました。結果を送りました。\n"), []);
    assert.deepEqual(findingsOf(RULE, "資料を確認しました。手順を修正しました。結果を報告しました。\n"), [
      "「〜しました」で終わる文が 3 文続いています（2 文まで）",
    ]);
  });

  it("間に違う文末が入れば続きが切れ、段落をまたいでも続かない", () => {
    assert.deepEqual(findingsOf(RULE, "この機能は必要です。設定も簡単です。費用はかかりません。保守も楽です。\n"), []);
    assert.deepEqual(findingsOf(RULE, "この機能は必要です。設定も簡単です。\n\n費用も無料です。\n"), []);
  });

  it("前の語まで同じ文末を二文重ねただけなら、ふつうに数える", () => {
    assert.deepEqual(findingsOf(RULE, "火事はどこでも起きることがあります。台所の火事もあります。寝室の火事もあります。\n"), [
      "「〜あります」で終わる文が 3 文続いています（2 文まで）",
    ]);
  });

  it("前の語まで同じ文末を三文以上重ねた繰り返しは一つと数える", () => {
    assert.deepEqual(findingsOf(RULE, "最初の家は古い家でした。次の家も古い家でした。その次も古い家でした。\n"), []);
    assert.deepEqual(findingsOf(RULE, "北の町には医師がいます。南の町にも医師がいます。西の町にも医師がいます。人々の暮らしを支えています。\n"), []);
    assert.deepEqual(findingsOf(RULE, "建物は定額法を採用しております。機械は定率法を採用しております。車両も定率法を採用しております。\n"), [
      "「〜おります」で終わる文が 3 文続いています（2 文まで）",
    ]);
    assert.deepEqual(findingsOf(RULE, "北の町には医師が必要です。南の町には看護師が必要です。西の町には薬剤師が必要です。\n"), [
      "「〜です」で終わる文が 3 文続いています（2 文まで）",
    ]);
  });

  it("一つの文の中に「？」で並べた問いは書き手の文末ではないので比べない", () => {
    assert.deepEqual(findingsOf(RULE, "迷ったら自分に問います。たとえば、これは表か？行の並びか？列の名前か？などです。\n"), []);
    assert.deepEqual(findingsOf(RULE, "これは表か。行の並びか。列の名前か。\n"), ["「〜か」で終わる文が 3 文続いています（2 文まで）"]);
  });

  it("見出しの語（［通信関連］、化学品事業……）で始まる文は新しい項目で、前の項目の文とは続かない", () => {
    assert.deepEqual(
      findingsOf(
        RULE,
        "［部品］（日本）　精密部品の製造を行っております。［機器］（日本、アジア）　検査機器の製造を行っております。［通信］（北米）　光部品の製造を行っております。\n",
      ),
      [],
    );
    assert.deepEqual(
      findingsOf(RULE, "化学品事業……　当社が製造し、販売しております。なお、原料の一部は仕入れております。機能品事業……　当社が製造し、販売しております。\n"),
      [],
    );
    // 同じ項目の中で三文続けば指す。
    assert.deepEqual(findingsOf(RULE, "【部品】精密部品を製造しております。検査も行っております。販売も行っております。\n"), [
      "「〜おります」で終わる文が 3 文続いています（2 文まで）",
    ]);
  });

  it("体言止めは比べず、続きを切る", () => {
    assert.deepEqual(findingsOf(RULE, "この機能は必要です。設定も簡単です。手順の確認。費用も無料です。\n"), []);
  });

  it("変換で一文に平らになった表（数字のセルがつながったもの）とその後の注は、前の文の続きと見ない（自作）", () => {
    const table =
      "主要な設備は、次のとおりであります。事業所名帳簿価額（百万円）建物機械装置合計本社工場1,7275,6337,360北工場3336781,011（注）＊印は、賃借分であります。従業員数欄の（外書）は、臨時従業員数であります。\n";
    assert.deepEqual(findingsOf(RULE, table), []);
    assert.deepEqual(findingsOf(RULE, "主要な設備は、次のとおりであります。本社工場は賃借分であります。北工場は自社の所有であります。\n"), [
      "「〜であります」で終わる文が 3 文続いています（2 文まで）",
    ]);
  });

  it("見出しの行が単位の括弧で閉じる表を平らにした段落は、行のセルの文を続きと見ない（自作）", () => {
    const table =
      "【関係会社の状況】名称住所資本金(千円)議決権の所有割合(％)役員の兼任等(名)関係内容北海運送株式会社札幌市10,000物流事業90.001当社の荷物の運送を行っております。当社より倉庫の賃貸を受けております。南海不動産株式会社福岡市30,000不動産事業100.002当社の建物の管理を行っております。(注) 主要な事業の内容欄には、セグメントの名称を記載しております。\n";
    assert.deepEqual(findingsOf(RULE, table), []);
  });
});

describe("endingRuns", () => {
  it("比べられない文は一文の続きを作らない", () => {
    const sentences = buildDocument("a.md", "手順の確認。資料の確認。必要です。\n", ja).sentences;
    assert.deepEqual(
      endingRuns(sentences).map((run) => run.length),
      [1],
    );
  });
});

describe("closingPhraseOf / beatsOf", () => {
  const BEING: ReadonlySet<string> = new Set(["いる", "ある"]);
  const sentencesOf = (text: string) => buildDocument("a.md", text, ja).sentences;

  it("述語の前の内容語から文末まで", () => {
    assert.deepEqual(
      sentencesOf("古い家でした。医師がいます。資料を確認しました。").map((sentence) => closingPhraseOf(sentence, BEING)),
      ["古い家でした", "医師がいます", undefined],
    );
  });

  it("助動詞で終わらない文には無い", () => {
    assert.deepEqual(
      sentencesOf("手順の確認。").map((sentence) => closingPhraseOf(sentence, BEING)),
      [undefined],
    );
  });

  it("て形・付属の語・行いの名詞（補助、採用）の述語には無い。報告が同じ行いを書き並べるのは単調な続き", () => {
    assert.deepEqual(
      sentencesOf("定額法を採用しております。送ることもできます。損害がないのです。補助を行った。").map((sentence) => closingPhraseOf(sentence, BEING)),
      [undefined, undefined, undefined, undefined],
    );
  });

  it("同じ締めの句が三文以上続けば一拍、二文なら二拍", () => {
    assert.equal(beatsOf(sentencesOf("古い家でした。古い家でした。古い家でした。新しい家でした。"), BEING), 2);
    assert.equal(beatsOf(sentencesOf("古い家でした。古い家でした。新しい家でした。"), BEING), 3);
    assert.equal(beatsOf(sentencesOf("必要です。重要です。"), BEING), 2);
    assert.equal(beatsOf([], BEING), 0);
  });
});

describe("tari-unpaired", () => {
  const RULE = "tari-unpaired";

  it("一つの「たり」の後に読点か別の述語が来れば指す", () => {
    assert.deepEqual(findingsOf(RULE, "休日は本を読んだり、映画を見ます。\n"), ["「だり」が一つだけで、対になる「〜たり」がありません"]);
    assert.deepEqual(findingsOf(RULE, "会議では資料を配ったり説明しました。\n"), ["「たり」が一つだけで、対になる「〜たり」がありません"]);
  });

  it("対になっていれば、また「する」で閉じれば指さない", () => {
    assert.deepEqual(findingsOf(RULE, "休日は本を読んだり、映画を見たりします。\n"), []);
    assert.deepEqual(findingsOf(RULE, "電車が遅れたりする。\n"), []);
    assert.deepEqual(findingsOf(RULE, "電車が遅れたりもします。\n"), []);
  });

  it("対の片方を解析器が助動詞と読んでも対と数える（〜であったり、〜していたりと）", () => {
    assert.deepEqual(findingsOf(RULE, "書いていたり、読んでいたりと忙しい。\n"), []);
    assert.deepEqual(findingsOf(RULE, "手順が短いだけであったり、名前が素直であったりと、扱いやすい道具です。\n"), []);
    assert.deepEqual(findingsOf(RULE, "書いていたり、読んでいます。\n"), ["「たり」が一つだけで、対になる「〜たり」がありません"]);
    assert.deepEqual(findingsOf(RULE, "一日たりとも休まず、休日は本を読んだり、映画を見ます。\n"), ["「だり」が一つだけで、対になる「〜たり」がありません"]);
  });

  it("並べない「たり」と、鉤括弧の中は見ない", () => {
    assert.deepEqual(findingsOf(RULE, "一日たりとも休みません。\n"), []);
    assert.deepEqual(findingsOf(RULE, "彼は「本を読んだり、映画を見る」と書いた。\n"), []);
  });

  it("語に付かず括弧や引用符の後ろに置いた「たり」は、文法の語として挙げたもので、使っていない", () => {
    assert.deepEqual(findingsOf(RULE, "並立助詞(**たり**)が連続するのは、意図した使い方であるため許可します。\n"), []);
    assert.deepEqual(findingsOf(RULE, "並立助詞（たり）が続くときは、対にして使います。\n"), []);
    assert.deepEqual(findingsOf(RULE, '助詞の"たり"が続くときは、対にして使います。\n'), []);
    // 括弧の中でも、動詞に付いた「たり」は使ったものなので、これまでどおり指す。
    assert.deepEqual(findingsOf(RULE, "休日は（本を読んだり、映画を見ます）。\n"), ["「だり」が一つだけで、対になる「〜たり」がありません"]);
  });
});

describe("adverb-without-negation", () => {
  const RULE = "adverb-without-negation";

  it("打ち消しの無い「全然」を指す", () => {
    assert.deepEqual(findingsOf(RULE, "納期は全然大丈夫です。\n"), ["「全然」の後に打ち消しがありません"]);
    assert.deepEqual(findingsOf(RULE, "この手順は決して難しいです。\n"), ["「決して」の後に打ち消しがありません"]);
  });

  it("打ち消しの語か、打ち消しの頭を持つ語があれば指さない", () => {
    assert.deepEqual(findingsOf(RULE, "予算が全然足りない。\n"), []);
    assert.deepEqual(findingsOf(RULE, "全然問題ありません。\n"), []);
    assert.deepEqual(findingsOf(RULE, "結果は全然違います。\n"), []);
    assert.deepEqual(findingsOf(RULE, "説明が全然不十分だ。\n"), []);
    assert.deepEqual(findingsOf(RULE, "到底無理だ。\n"), []);
  });

  it("副詞ごとに見て、鉤括弧の中の打ち消しは数えない", () => {
    assert.deepEqual(findingsOf(RULE, "全然問題ありませんが、決して簡単です。\n"), ["「決して」の後に打ち消しがありません"]);
    assert.deepEqual(findingsOf(RULE, "決して簡単ですが、全然問題ありません。\n"), []);
    assert.deepEqual(findingsOf(RULE, "全然「問題ありません」と言いました。\n"), ["「全然」の後に打ち消しがありません"]);
  });

  it("鉤括弧の中と、ブログでは見ない", () => {
    assert.deepEqual(findingsOf(RULE, "彼は「全然大丈夫です」と言った。\n"), []);
    assert.deepEqual(findingsOf(RULE, "納期は全然大丈夫です。\n", "normal", "blog/tech"), []);
  });
});

describe("yori-as-from", () => {
  const RULE = "yori-as-from";

  it("起点の「より」を指す", () => {
    assert.deepEqual(findingsOf(RULE, "新しい窓口は4月1日より受付を開始します。\n"), ["起点の「より」は「から」と書けます"]);
    assert.deepEqual(findingsOf(RULE, "詳細は担当者よりご連絡いたします。\n"), ["起点の「より」は「から」と書けます"]);
    assert.deepEqual(findingsOf(RULE, "本日より順次発送します。\n"), ["起点の「より」は「から」と書けます"]);
    assert.deepEqual(findingsOf(RULE, "東京より参りました。\n"), ["起点の「より」は「から」と書けます"]);
    assert.deepEqual(findingsOf(RULE, "本日より、順次発送します。\n"), ["起点の「より」は「から」と書けます"]);
  });

  it("比べる「より」と「により」は指さない", () => {
    assert.deepEqual(findingsOf(RULE, "これより大きい。\n"), []);
    assert.deepEqual(findingsOf(RULE, "昨年より増えた。\n"), []);
    assert.deepEqual(findingsOf(RULE, "昨年より販売が増えた。\n"), []);
    assert.deepEqual(findingsOf(RULE, "法令により定める。\n"), []);
  });

  it("比べられている名詞は動作として読まない", () => {
    assert.deepEqual(findingsOf(RULE, "昨年より案内の数が多い。\n"), []);
    assert.deepEqual(findingsOf(RULE, "昨年より販売台数が増えた。\n"), []);
    assert.deepEqual(findingsOf(RULE, "昨年より受付件数を増やした。\n"), []);
    assert.deepEqual(findingsOf(RULE, "昨年より新規受付を増やした。\n"), []);
    assert.deepEqual(findingsOf(RULE, "昨年より受付を増やした。\n"), []);
  });

  it("名詞を重ねた動作の語も起点として読む", () => {
    assert.deepEqual(findingsOf(RULE, "本日より受付を開始します。\n"), ["起点の「より」は「から」と書けます"]);
    assert.deepEqual(findingsOf(RULE, "本日より新規受付を開始します。\n"), ["起点の「より」は「から」と書けます"]);
    assert.deepEqual(findingsOf(RULE, "本日より受付開始します。\n"), ["起点の「より」は「から」と書けます"]);
    assert.deepEqual(findingsOf(RULE, "4月より一般販売を開始します。\n"), ["起点の「より」は「から」と書けます"]);
    assert.deepEqual(findingsOf(RULE, "本日より受付開始。\n"), ["起点の「より」は「から」と書けます"]);
  });

  it("プレスリリースの決まった言い方（〜日より開始いたします）は指さない", () => {
    const release = "新サービスを12月1日より開始いたします。\n";
    assert.equal(firedRules(ja, release, "business/press-release").includes(RULE), false);
    assert.equal(firedRules(ja, release, "business/report").includes(RULE), true);
  });
});

describe("colloquial-opener", () => {
  const RULE = "colloquial-opener";

  it("話し言葉の接続詞で始まる文を指す", () => {
    assert.deepEqual(findingsOf(RULE, "在庫が足りません。なので、出荷は来週になります。\n"), ["「なので」で始まる文が 1 個あります（1 個から）"]);
    assert.deepEqual(findingsOf(RULE, "費用は増えます。でも、作業は半分になります。\n"), ["「でも」で始まる文が 1 個あります（1 個から）"]);
  });

  it("文の途中と書き言葉の接続詞、ブログは指さない", () => {
    assert.deepEqual(findingsOf(RULE, "在庫が足りないので、出荷は来週になります。\n"), []);
    assert.deepEqual(findingsOf(RULE, "在庫が足りません。そのため、出荷は来週になります。\n"), []);
    assert.deepEqual(findingsOf(RULE, "在庫が足りません。なので、出荷は来週です。\n", "normal", "blog/tech"), []);
  });

  it("インラインコードの後ろの「でも」は文の頭ではない", () => {
    assert.deepEqual(findingsOf(RULE, "`explain` でも、数字の代わりに重さが出ます。\n"), []);
    assert.deepEqual(findingsOf(RULE, "`explain` を使います。でも、数字は出ません。\n"), ["「でも」で始まる文が 1 個あります（1 個から）"]);
  });

  it("問いの見出しや「！」で砕けた口調を選んだ文書では、話し言葉の接続詞も口調に合う", () => {
    const casual =
      "# 休憩室に本棚を置きませんか？\n\n## なんで本棚？\n\n休憩室が少し寂しいです。なので、本棚がいいと思っています。\n\nぜひ相談させてください！\n";
    assert.deepEqual(findingsOf(RULE, casual), []);
    const oneMark = "# 休憩室の本棚について\n\n## 理由\n\n休憩室が少し寂しいです。なので、本棚がいいと思っています。\n\nぜひ相談させてください！\n";
    assert.deepEqual(findingsOf(RULE, oneMark), ["「なので」で始まる文が 1 個あります（1 個から）"]);
  });
});
