import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { measuredOffOn } from "../scripts/rules-measure-files.ts";
import { definesInBracket } from "../packages/chaff/src/detectors/bracket-definition.ts";

// max-kanji-continuous: 法令の名前に付いた「上」、組織の名前に付いた役職、括弧で定義した語。例文は自作。

const RULES = loadRules("ja");
const KANJI_AT_NORMAL = { "max-kanji-continuous": RULES.find((rule) => rule.id === "max-kanji-continuous")?.levels.normal ?? 0 };

const kanjiWords = (source: string, genre = "docs/faq"): string[] =>
  runRules(buildDocument("t.md", source, ja), RULES, measuredOffOn(genre), true, genre, KANJI_AT_NORMAL)
    .findings.filter((finding) => finding.rule === "max-kanji-continuous")
    .map((finding) => String(finding.values?.["word"]));

describe("definesInBracket", () => {
  const statements = ["をいう", "をいいます"];
  it("すぐ後ろの括弧の中の文が定義の言い回しで終わる", () => {
    assert.equal(definesInBracket("（当社の仕組みをいう。）を使う", statements), true);
    assert.equal(definesInBracket("（当社の仕組みをいいます。以下同じです。）", statements), true);
    assert.equal(definesInBracket("(当社の仕組みをいう)", statements), true);
    assert.equal(definesInBracket("（甲（乙をいう。）の丙をいう。）", statements), true);
  });

  it("定義でない括弧、離れた括弧、閉じない括弧、空は定義でない", () => {
    assert.equal(definesInBracket("（略称は基盤）を使う", statements), false);
    assert.equal(definesInBracket("を使う（当社の仕組みをいう。）", statements), false);
    assert.equal(definesInBracket("（当社の仕組みをいう。", statements), false);
    assert.equal(definesInBracket("（いうまでもない）", statements), false);
    assert.equal(definesInBracket("（略称は基盤。基盤とは仕組みをいう。）", statements), false);
    assert.equal(definesInBracket("", statements), false);
    assert.equal(definesInBracket("（）", statements), false);
  });
});

describe("max-kanji-continuous: 名前の後ろに付いた語と、定義した語", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("valid: 法令の名前に付いた「上」は名前の外", () => {
    assert.deepEqual(kanjiWords("旧有線電気通信法上の届出は要りません。"), []);
  });

  it("invalid: 法令の名前で閉じない連なりの「上」は数える", () => {
    assert.deepEqual(kanjiWords("業務効率化推進体制上の課題を挙げます。"), ["業務効率化推進体制上"]);
  });

  it("valid: 組織の名前に付いた役職は、文の中でも一つの名前", () => {
    assert.deepEqual(kanjiWords("令和5年4月1日付厚生労働省健康局長の通知に従います。"), []);
    assert.deepEqual(kanjiWords("国土交通省都市局長が答えた。"), []);
  });

  it("invalid: 役職の前が組織の名前でなければ、まるごと数える", () => {
    assert.deepEqual(kanjiWords("情報処理推進機構理事長が答えた。"), ["情報処理推進機構理事長"]);
    assert.deepEqual(kanjiWords("業務改善推進委員会委員長が答えた。"), ["業務改善推進委員会委員長"]);
  });

  it("valid: すぐ後ろの括弧で定義した語は、文書のどこでも数えない", () => {
    const source = "費用は顧客情報管理支援基盤（当社が顧客の連絡先を管理する仕組みをいいます。）で示します。\n\n控えは顧客情報管理支援基盤に残ります。\n";
    assert.deepEqual(kanjiWords(source), []);
  });

  it("invalid: 定義でない括弧が続く語は数える", () => {
    assert.deepEqual(kanjiWords("顧客情報管理支援基盤（略称は基盤）を使います。"), ["顧客情報管理支援基盤"]);
  });
});
