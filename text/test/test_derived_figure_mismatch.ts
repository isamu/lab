import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { disagreeingDifference, disagreeingMultiple } from "../packages/chaff/src/structure/derived-figure.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// 差や倍数が二つの値と合わない（derived-figure-mismatch）。例文はすべて自作。

const RULE = "derived-figure-mismatch";

const findings = (adapter: LanguageAdapter, ...paragraphs: string[]): string[] =>
  runRules(buildDocument("t.md", `# T\n\n${paragraphs.join("\n\n")}\n`, adapter), loadRules(adapter.id), { [RULE]: "normal" }, false, "business/report")
    .findings.filter((finding) => finding.rule === RULE)
    .map(
      (finding) =>
        `${String(finding.values["first"])}→${String(finding.values["second"])}: ${String(finding.values["written"])}≠${String(finding.values["computed"])}`,
    );

const jaFound = (...paragraphs: string[]): string[] => findings(ja, ...paragraphs);
const enFound = (...paragraphs: string[]): string[] => findings(en, ...paragraphs);

const exact = (value: number, raw = String(value)) => ({ value, decimals: raw.includes(".") ? (raw.split(".")[1]?.length ?? 0) : 0, raw });

describe("derived-figure-mismatch: the arithmetic of a difference", () => {
  it("gives the difference when the amount written is not it", () => {
    assert.equal(disagreeingDifference(exact(50), exact(70), exact(30), 1), 20);
    assert.equal(disagreeingDifference(exact(500), exact(700), exact(300), 1), 200);
    assert.equal(disagreeingDifference(exact(70), exact(50), exact(30), -1), 20);
  });
  it("accepts the amount within the rounding of the three figures", () => {
    assert.equal(disagreeingDifference(exact(50), exact(70), exact(20), 1), undefined);
    assert.equal(disagreeingDifference(exact(1.0, "1.0"), exact(1.5, "1.5"), exact(0.5, "0.5"), 1), undefined);
    assert.equal(disagreeingDifference(exact(1234), exact(1500), exact(270), 1), undefined);
    assert.equal(disagreeingDifference(exact(1.04, "1.04"), exact(1.5, "1.5"), exact(0.46, "0.46"), 1), undefined);
  });
  it("does not compare values that moved the other way, did not move, or are not numbers", () => {
    assert.equal(disagreeingDifference(exact(70), exact(50), exact(30), 1), undefined);
    assert.equal(disagreeingDifference(exact(50), exact(50), exact(30), 1), undefined);
    assert.equal(disagreeingDifference(exact(50), exact(70), exact(0), 1), undefined);
    assert.equal(disagreeingDifference(exact(Number.NaN), exact(70), exact(30), 1), undefined);
  });
});

describe("derived-figure-mismatch: the arithmetic of a multiple", () => {
  it("gives the multiple when the one written is not it", () => {
    assert.equal(disagreeingMultiple(exact(200), exact(300), exact(2)), 1.5);
    assert.equal(disagreeingMultiple(exact(100), exact(400), exact(3)), 4);
  });
  it("accepts a multiple near the two values' ratio", () => {
    assert.equal(disagreeingMultiple(exact(200), exact(400), exact(2)), undefined);
    assert.equal(disagreeingMultiple(exact(100), exact(296), exact(3)), undefined);
    assert.equal(disagreeingMultiple(exact(1000), exact(1250), exact(1.25, "1.25")), undefined);
    assert.equal(disagreeingMultiple(exact(10), exact(15.2, "15.2"), exact(1.5, "1.5")), undefined);
  });
  it("does not compare a zero or negative value, a multiple of one or less, or no number", () => {
    assert.equal(disagreeingMultiple(exact(0), exact(300), exact(2)), undefined);
    assert.equal(disagreeingMultiple(exact(200), exact(-300), exact(2)), undefined);
    assert.equal(disagreeingMultiple(exact(200), exact(300), exact(1)), undefined);
    assert.equal(disagreeingMultiple(exact(200), exact(300), exact(0.5, "0.5")), undefined);
    assert.equal(disagreeingMultiple(exact(200), exact(Number.NaN), exact(2)), undefined);
  });
});

describe("derived-figure-mismatch: Japanese", () => {
  it("reports a difference its two values do not give", () => {
    assert.deepEqual(jaFound("売上は500万円から700万円へ300万円増加しました。"), ["500万円→700万円: 300万円≠200万円"]);
    assert.deepEqual(jaFound("会員は1,200人から1,050人に、250人減りました。"), ["1,200人→1,050人: 250人≠150人"]);
    assert.deepEqual(jaFound("売上は500万円から700万円となり、300万円の増加でした。"), ["500万円→700万円: 300万円≠200万円"]);
  });
  it("reports a multiple its two values do not give", () => {
    assert.deepEqual(jaFound("問い合わせは前年の200件の2倍の300件でした。"), ["200件→300件: 2倍≠1.5倍"]);
    assert.deepEqual(jaFound("会費は月額10万円の3倍にあたる20万円です。"), ["10万円→20万円: 3倍≠2倍"]);
  });
  it("does not report figures that agree", () => {
    [
      "売上は500万円から700万円へ200万円増加しました。",
      "会員は1,200人から1,050人に、150人減りました。",
      "問い合わせは前年の200件の2倍の400件でした。",
      "時給1,000円の1.25倍の1,250円を支払います。",
    ].forEach((sentence) => assert.deepEqual(jaFound(sentence), [], sentence));
  });
  it("does not read a rough or bounded figure, mixed units, percentages or a tail of an amount", () => {
    [
      "売上は約500万円から700万円へ300万円増加しました。",
      "売上は500万円から700万円へ約300万円増加しました。",
      "売上は500万円から700万円へ300万円以上増加しました。",
      "問い合わせは前年の200件の約2倍の300件でした。",
      "売上は500万円から1億円へ300万円増加しました。",
      "シェアは50%から70%へ30%増加しました。",
      "売上は1億500万円から1億700万円へ300万円増加しました。",
      "問い合わせは前年の200件の2倍の300人でした。",
      "利用は2020年から2025年に3年増えました。",
    ].forEach((sentence) => assert.deepEqual(jaFound(sentence), [], sentence));
  });
  it("does not read an amount of another clause or a multiple with no value after it", () => {
    [
      "売上は500万円から700万円に増え、利益は300万円増加しました。",
      "定員30名の2倍の応募がありました。",
      "問い合わせは前年の200件の2倍増の300件でした。",
    ].forEach((sentence) => assert.deepEqual(jaFound(sentence), [], sentence));
  });
});

describe("derived-figure-mismatch: English", () => {
  it("reports a difference its two values do not give", () => {
    assert.deepEqual(enFound("The fee went from $50 to $70, an increase of $30."), ["$50→$70: $30≠$20"]);
    assert.deepEqual(enFound("Membership fell from 1,200 to 1,050, a drop of 250."), ["1,200→1,050: 250≠150"]);
    assert.deepEqual(enFound("Revenue rose from $1.0 million to $1.5 million, up $0.7 million."), ["$1.0 million→$1.5 million: $0.7 million≠$0.5 million"]);
  });
  it("reports a multiple its two values do not give", () => {
    assert.deepEqual(enFound("Orders reached three times last year's 100, at 400."), ["100→400: three times≠4 times"]);
    assert.deepEqual(enFound("Orders reached 400, three times last year's 100."), ["100→400: three times≠4 times"]);
    assert.deepEqual(enFound("Sign-ups came to 250, twice the 100 we had in spring."), ["100→250: twice≠2.5 times"]);
  });
  it("does not report figures that agree", () => {
    [
      "The fee went from $50 to $70, an increase of $20.",
      "Revenue rose from $1.0 million to $1.5 million, up $0.5 million.",
      "Orders reached 300, three times last year's 100.",
      "Sign-ups came to 200, twice the 100 we had in spring.",
    ].forEach((sentence) => assert.deepEqual(enFound(sentence), [], sentence));
  });
  it("does not read a rough or bounded figure, mixed units, percentages, years or another base", () => {
    [
      "The fee went from about $50 to $70, an increase of $30.",
      "The fee went from $50 to $70, an increase of about $30.",
      "The fee went from $50 to $70, an increase of over $30.",
      "Revenue rose from $1.5 to $2.5 million, up $2 million.",
      "Waiting fell from 3 hours to 2 hours, a drop of 90 minutes.",
      "Share rose from 50% to 70%, an increase of 30%.",
      "Visits grew from 2020 to 2025, an increase of 3.",
      "The fee went from $50 to $70, up $30 over last year.",
      "Orders reached about three times last year's 100, at 400.",
      "Orders reached 400, three times more than last year's 100.",
      "Orders reached 400 units, three times last year's 100 visits.",
    ].forEach((sentence) => assert.deepEqual(enFound(sentence), [], sentence));
  });
});
