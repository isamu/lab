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
