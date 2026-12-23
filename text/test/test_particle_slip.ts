import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 助詞の書き損じ（particle-slip）。例文は自作。

const RULE = "particle-slip";

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string, genre = "business/report"): readonly string[] => namedRuleRun(RULE, source, ja, "a.md", genre).findings;

const reported = (sentence: string): boolean => findingsOf(`${sentence}\n`).length > 0;

describe("particle-slip: 「を」で受けた語を「〜ができる」で終える", () => {
  it("「を」の後ろに動作の名詞と「ができる」「が可能」", () => {
    assert.deepEqual(findingsOf("新しい担当者は英語を会話ができる。\n"), ["「英語を会話ができる」で、「を」で受けた語を受ける動詞がありません"]);
    [
      "日本語を勉強ができる環境を整えます。",
      "地域で新しい価値を創出ができる仕組みです。",
      "申請書を確認が可能です。",
      "英語を日常会話ができる人を探しています。",
    ].forEach((sentence) => assert.ok(reported(sentence), sentence));
  });

  it("正しい形は言わない", () => {
    [
      "英語を話すことができる。",
      "英語の会話ができる。",
      "英語を会話できる。",
      "英語で会話ができる。",
      "英語を、会話ができる人に教わる。",
      "申請書の確認が可能です。",
    ].forEach((sentence) => assert.ok(!reported(sentence), sentence));
  });

  it("鉤括弧で引いた言葉の中は言わない", () => {
    assert.ok(!reported("「英語を会話ができる」は誤った言い方です。"));
  });
});

describe("particle-slip: 見出しの「〜ついて」に「に」が無い", () => {
  it("名詞のすぐ後ろの「ついて」で終わる見出し", () => {
    assert.deepEqual(findingsOf("# 料金ついて\n\n本文です。\n"), ["「料金ついて」で、「について」の「に」が抜けています"]);
    ["## 定期点検の日程ついて\n\n本文です。\n", "# 解約手続きついてのご案内\n\n本文です。\n", "# 参加費ついて\n\n本文です。\n"].forEach((source) =>
      assert.ok(findingsOf(source).length > 0, source),
    );
  });

  it("正しい形と、見出しでない文は言わない", () => {
    [
      "# 料金について\n\n本文です。\n",
      "# 身についている習慣\n\n本文です。\n",
      "# 傷ついて\n\n本文です。\n",
      "# 気づいて\n\n本文です。\n",
      "# 色ついて\n\n本文です。\n",
      "料金ついて説明します。\n",
    ].forEach((source) => assert.deepEqual(findingsOf(source), [], source));
  });
});

describe("particle-slip: 述語と「こと」のあいだの余計な「に」", () => {
  it("述語の終わりのすぐ後ろの「にこと」", () => {
    assert.deepEqual(findingsOf("手洗いが大切であるにことに気を付けてください。\n"), [
      "「大切であるにことに」で、述語と「こと」のあいだに余計な「に」があります",
    ]);
    ["期限を守るにことが大切です。", "結果が正しいにことを確かめる。", "確認したにことを報告します。"].forEach((sentence) =>
      assert.ok(reported(sentence), sentence),
    );
  });

  it("正しい形と決まった言い回しは言わない", () => {
    [
      "手洗いが大切であることに気を付けてください。",
      "言うにこと欠いて、そんな話をする。",
      "言うに事欠いて、そんな話をする。",
      "驚いたことに、雨はやんだ。",
    ].forEach((sentence) => assert.ok(!reported(sentence), sentence));
  });
});

describe("particle-slip: 「とする」の「と」が抜けた「問題する」", () => {
  it("「と」を取る名詞のすぐ後ろの「する」", () => {
    assert.deepEqual(findingsOf("この点は問題されていない。\n"), ["「問題され」で、「する」の前の「と」（または「に」）が抜けています"]);
    ["子供を対象する講座を開きます。", "合意を前提する。", "利益を目的する団体です。", "売上を目標する。", "若手を中心する体制です。"].forEach((sentence) =>
      assert.ok(reported(sentence), sentence),
    );
  });

  it("正しい形と、「する」を取れる名詞は言わない", () => {
    [
      "この点は問題とされていない。",
      "この点を問題にする。",
      "この点を問題視する。",
      "子供を対象とする講座です。",
      "自炊は基本しない。",
      "残業は原則しない。",
      "業績が安定している。",
      "東京に所在する会社です。",
    ].forEach((sentence) => assert.ok(!reported(sentence), sentence));
  });
});

describe("particle-slip: 名詞として読む「定め」の前の「の」が抜けた形", () => {
  it("助詞のすぐ後ろの動詞の連用形と、「によらず」「に基づき」「に従い」", () => {
    assert.deepEqual(findingsOf("前項まで定めによらず、会社が許可した場合は支給する。\n"), [
      "「前項まで定めによらず」で、助詞と名詞のあいだの「の」が抜けています",
    ]);
    ["前項まで定めに従う。", "前項まで定めに基づき、支給する。", "第5条まで定めによらない場合がある。"].forEach((sentence) =>
      assert.ok(reported(sentence), sentence),
    );
  });

  it("正しい形と、「寄る」と読める形は言わない", () => {
    [
      "前項までの定めによらず、会社が許可した場合は支給する。",
      "規程の定めにより支給する。",
      "委員会の申出に基づいて決める。",
      "帰りに本を返しによる。",
      "帰りに母に会いによる。",
      "駅まで迎えによった。",
      "駅まで迎えによって帰る。",
    ].forEach((sentence) => assert.ok(!reported(sentence), sentence));
  });
});
