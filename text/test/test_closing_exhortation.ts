import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { exhortationIn, exhortationWords } from "../packages/chaff/src/detectors/closing-exhortation.ts";
import { tokenizedLexicons } from "../packages/chaff/src/lexicon-tokens.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import type { LanguageAdapter, Level } from "../packages/chaff/src/plugin.ts";

// closing-exhortation: the closing of a post cheers the reader on or promises the outcome. One is ordinary; two in the
// closing are the stock ending. Self-written samples.

before(async () => {
  await en.prepare?.({ pos: true });
  await ja.prepare?.({ pos: true });
});

const findings = (source: string, adapter: LanguageAdapter, level?: Level, genre = "blog/essay") =>
  runRules(
    buildDocument("t.md", source, adapter),
    loadRules(adapter.id),
    level === undefined ? {} : { "closing-exhortation": level },
    true,
    genre,
  ).findings.filter((finding) => finding.rule === "closing-exhortation");

const sentenceOf = (adapter: LanguageAdapter, text: string) => {
  const doc = buildDocument("t.md", text, adapter);
  const sentence = doc.sentences[0];
  assert.ok(sentence !== undefined);
  return sentence;
};

const lexiconOf = (adapter: LanguageAdapter) => exhortationWords(tokenizedLexicons(adapter.lexicons, adapter)["closing-exhortation"] ?? []);

describe("exhortationIn", () => {
  const cheering: ReadonlyArray<readonly [LanguageAdapter, string]> = [
    [ja, "ぜひ一度、試してみてください。"],
    [ja, "ぜひ、毎朝の習慣にしましょう。"],
    [ja, "きっと、いつもの街が少し違って見えるはずだ。"],
    [ja, "一度、家の周りを歩いてみてほしい。"],
    [en, "You've got this."],
    [en, "Happy baking!"],
    [en, "Happy baking!”"],
    [ja, "まずは手元の小さなファイルで、設定を確かめるところから始めてみてください。"],
    [ja, "まずは気になった一つから、お試しください。"],
    [ja, "ぜひお試しください。"],
    [en, "Give it a try."],
    [en, "Why not give it a go this weekend?"],
    [en, "Start small today."],
    [ja, "最初のうちは先輩に見てもらいながら、一度経験してみてください。"],
    [ja, "週末に一度、体験してみてください。"],
  ];
  cheering.forEach(([adapter, text]) => {
    it(`finds 「${text}」`, () => assert.notEqual(exhortationIn(sentenceOf(adapter, text), lexiconOf(adapter)), undefined));
  });

  const plain: ReadonlyArray<readonly [LanguageAdapter, string]> = [
    [ja, "ぜひご検討ください。"],
    [ja, "はずの部品が届きました。きっと"],
    [ja, "明日は雨のはずです。"],
    [en, "I'm happy to help!"],
    [en, "Happy customers came back."],
    [ja, "まずは設定ファイルを開きます。"],
    [ja, "詳しくは公式の手引きをお試しください。"],
    [en, "Start the server before the tests."],
    [en, "We shipped it today."],
    [ja, "複合機の初期設定が高い解像度になっていることもあるので、一度確認してみてください。"],
    [ja, "画面が固まったら、一度ログアウトしてみてください。"],
  ];
  plain.forEach(([adapter, text]) => {
    it(`does not find 「${text}」`, () => assert.equal(exhortationIn(sentenceOf(adapter, text), lexiconOf(adapter)), undefined));
  });
});

describe("closing-exhortation", () => {
  const JA_POST =
    "# 朝の散歩\n\n朝の散歩を半年続けました。\n\nもし朝の時間をもてあましているなら、一度、家の周りを歩いてみてほしい。きっと、いつもの街が少し違って見えるはずだ。\n";

  it("reports two cheering lines in the closing", () => {
    assert.equal(findings(JA_POST, ja).length, 2);
    assert.equal(findings("# Bread\n\nI baked bread every week.\n\nYou've got this. Happy baking!\n", en).length, 2);
  });

  it("leaves one alone at normal before the last paragraph, and reports it at strict", () => {
    const one = "# 朝の散歩\n\n朝の散歩を半年続けました。\n\n起きる時刻が早くなりました。きっと続けられるはずです。\n\n体重は変わらなかった。\n";
    assert.deepEqual(findings(one, ja), []);
    assert.equal(findings(one, ja, "strict").length, 1);
  });

  it("reports one in the last paragraph of a blog post on its own", () => {
    const ja1 =
      "# 索引\n\n索引を張ると検索が速くなります。\n\n## まとめ\n\n索引は読む速さと書く速さの取引です。まずは小さな表で、実行計画を見るところから始めてみてください。\n";
    const found = findings(ja1, ja, undefined, "blog/tech");
    assert.equal(found.length, 1);
    assert.equal(found[0]?.variant, "alone");
    const en1 = "# Indexes\n\nAn index makes reads faster.\n\n## Wrapping up\n\nAn index trades write speed for read speed. Give it a try on a small table.\n";
    assert.equal(findings(en1, en, undefined, "blog/tech").length, 1);
    const invited = "# 衝突\n\n二人が同じ行を変えると衝突します。\n\n衝突はよくあることです。最初のうちは先輩と一緒に、一度経験してみてください。\n";
    assert.equal(findings(invited, ja, undefined, "blog/tech")[0]?.variant, "alone");
    const instructed = "# 圧縮\n\n解像度を下げると小さくなります。\n\n初期設定が高い解像度のこともあるので、一度確認してみてください。\n";
    assert.deepEqual(findings(instructed, ja, undefined, "blog/tech"), []);
  });

  it("keeps two needed for one in the last paragraph outside blogs", () => {
    const report = "# 報告\n\n索引を張りました。\n\nまずは小さな表で、実行計画を見るところから始めてみてください。\n";
    assert.deepEqual(findings(report, ja, undefined, "business/report"), []);
  });

  it("leaves cheering outside the closing alone", () => {
    const early = [
      "# 散歩",
      "",
      "ぜひ一度、試してみてください。きっと楽しいはずです。",
      "",
      "## 半年後",
      "",
      "半年で起きる時刻が 30 分早くなった。",
      "",
      "## 結果",
      "",
      "体重は変わらなかった。",
      "",
    ].join("\n");
    assert.deepEqual(findings(early, ja), []);
  });

  it("leaves a business letter's ordinary closing alone", () => {
    assert.deepEqual(findings("# ご提案\n\n概要は以上です。\n\nぜひご検討ください。よろしくお願いいたします。\n", ja, undefined, "business/proposal"), []);
  });
});
