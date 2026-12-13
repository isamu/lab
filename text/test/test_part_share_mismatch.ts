import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { shareDiffers } from "../packages/chaff/src/structure/part-share.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// 部分の数と、全体に占める割合が合わない（part-share-mismatch）。例文はすべて自作。

const RULE = "part-share-mismatch";

const findings = (adapter: LanguageAdapter, ...paragraphs: string[]): string[] =>
  runRules(buildDocument("t.md", `# T\n\n${paragraphs.join("\n\n")}\n`, adapter), loadRules(adapter.id), { [RULE]: "normal" }, false, "business/report")
    .findings.filter((finding) => finding.rule === RULE)
    .map(
      (finding) =>
        `${String(finding.values["part"])}/${String(finding.values["whole"])}=${String(finding.values["computed"])}≠${String(finding.values["written"])}`,
    );

const jaFound = (...paragraphs: string[]): string[] => findings(ja, ...paragraphs);
const enFound = (...paragraphs: string[]): string[] => findings(en, ...paragraphs);

describe("part-share-mismatch: the arithmetic", () => {
  it("allows the share rounded down, to the nearest or up at its last digit", () => {
    assert.equal(shareDiffers(2, 3, 66, 0), false);
    assert.equal(shareDiffers(2, 3, 67, 0), false);
    assert.equal(shareDiffers(2, 3, 66.7, 1), false);
    assert.equal(shareDiffers(2, 3, 66.6, 1), false);
    assert.equal(shareDiffers(150, 200, 75, 0), false);
    assert.equal(shareDiffers(150, 200, 75.0, 1), false);
  });
  it("reports a share a whole step or more away", () => {
    assert.equal(shareDiffers(2, 3, 65, 0), true);
    assert.equal(shareDiffers(2, 3, 68, 0), true);
    assert.equal(shareDiffers(2, 3, 66.5, 1), true);
    assert.equal(shareDiffers(150, 200, 60, 0), true);
    assert.equal(shareDiffers(150, 200, 74.8, 1), true);
  });
  it("does not compare a part larger than its whole, a zero whole, or a share over 100%", () => {
    assert.equal(shareDiffers(250, 200, 60, 0), false);
    assert.equal(shareDiffers(0, 0, 60, 0), false);
    assert.equal(shareDiffers(150, 200, 120, 0), false);
    assert.equal(shareDiffers(Number.NaN, 200, 60, 0), false);
  });
});

describe("part-share-mismatch: Japanese", () => {
  it("reports a count and its bracketed share of the whole before it", () => {
    assert.deepEqual(jaFound("回答者200名のうち、150名（60%）が「満足」と答えました。"), ["150/200=75≠60"]);
    assert.deepEqual(jaFound("参加した200人中150人（60％）が、次回も参加したいと答えた。"), ["150/200=75≠60"]);
    assert.deepEqual(jaFound("回答者200名のうち、60%にあたる150名が「満足」と答えました。"), ["150/200=75≠60"]);
    assert.deepEqual(jaFound("回答者200名のうち、150名（全体の60%）が「満足」と答えました。"), ["150/200=75≠60"]);
  });
  it("reads every part of one whole, and reports only the one that disagrees", () => {
    assert.deepEqual(jaFound("社員200名のうち、女性は80名（40%）、男性は120名（50%）です。"), ["120/200=60≠50"]);
  });
  it("reads a part over its whole written with a slash", () => {
    assert.deepEqual(jaFound("正答は150/200問（60%）でした。"), ["150/200=75≠60"]);
    assert.deepEqual(jaFound("正答率は60%（150/200）でした。"), ["150/200=75≠60"]);
  });
  it("does not report a share that agrees, rounded at its last digit", () => {
    assert.deepEqual(jaFound("回答者200名のうち、150名（75%）が「満足」と答えました。"), []);
    assert.deepEqual(jaFound("回答者3名のうち、2名（67%）が「満足」と答えました。"), []);
    assert.deepEqual(jaFound("回答者3名のうち、2名（66.7%）が「満足」と答えました。"), []);
    assert.deepEqual(jaFound("正答率は75%（150/200）でした。"), []);
  });
  it("does not read a share of another base, a bound or a rough figure", () => {
    [
      "回答者200名のうち、150名（前年比10%増）が「満足」と答えました。",
      "回答者200名のうち、150名（全国の3%）が都内に住んでいます。",
      "回答者200名のうち、150名（約60%）が「満足」と答えました。",
      "回答者約200名のうち、150名（60%）が「満足」と答えました。",
      "回答者200名のうち、150名（60%以上）が「満足」と答えました。",
    ].forEach((sentence) => assert.deepEqual(jaFound(sentence), [], sentence));
  });
  it("does not read a part of a subset named after the whole", () => {
    assert.deepEqual(jaFound("回答者200名のうち150名（75%）が「満足」と答え、そのうち30名（20%）は「とても満足」でした。"), []);
  });
  it("does not read a part in another unit, or in another sentence", () => {
    assert.deepEqual(jaFound("予算1億円のうち、3,000万円（20%）を広告に使った。"), []);
    assert.deepEqual(jaFound("回答者は200名でした。", "150名（60%）が「満足」と答えました。"), []);
  });
  it("does not read a slash date or a chain of slashes", () => {
    assert.deepEqual(jaFound("2026/10/5（60%）の時点の数字です。"), []);
  });
});

describe("part-share-mismatch: English", () => {
  it("reports a count and its bracketed share of the whole", () => {
    assert.deepEqual(enFound("Of the 200 respondents, 150 (60%) said they were satisfied."), ["150/200=75≠60"]);
    assert.deepEqual(enFound("In total, 150 of the 200 respondents (60%) said they were satisfied."), ["150/200=75≠60"]);
    assert.deepEqual(enFound("We heard back from 150 out of 200 customers (60%) within a week."), ["150/200=75≠60"]);
    assert.deepEqual(enFound("Of the 200 respondents, 150 respondents (60 percent) said they were satisfied."), ["150/200=75≠60"]);
  });
  it("reads every part of one whole", () => {
    assert.deepEqual(enFound("Of the 1,200 staff, 300 (25%) work remotely and 600 (40%) work in the office."), ["600/1,200=50≠40"]);
  });
  it("reads a part over its whole written with a slash", () => {
    assert.deepEqual(enFound("The model answered 150/200 (60%) correctly."), ["150/200=75≠60"]);
    assert.deepEqual(enFound("Accuracy was 60% (150/200) on the test set."), ["150/200=75≠60"]);
  });
  it("does not report a share that agrees", () => {
    [
      "Of the 200 respondents, 150 (75%) said they were satisfied.",
      "In total, 150 of the 200 respondents (75%) said they were satisfied.",
      "Of the 3 reviewers, 2 (67%) approved.",
      "Of the 3 reviewers, 2 (66.7%) approved.",
    ].forEach((sentence) => assert.deepEqual(enFound(sentence), [], sentence));
  });
  it("does not read a rough figure, a bound, another base or a subset", () => {
    [
      "Of the 200 respondents, 150 (about 60%) said they were satisfied.",
      "Of the 200 respondents, 150 (over 60%) said they were satisfied.",
      "Of about 200 respondents, 150 (60%) said they were satisfied.",
      "Of the 200 respondents, 150 (up 10%) said they were satisfied.",
      "Of the 200 respondents, 150 (75%) were women, of whom 30 (25%) were over 60.",
      "Of the 2025 budget, 150 (60%) went to staff.",
      "Version 2 of 3 (60%) is done.",
    ].forEach((sentence) => assert.deepEqual(enFound(sentence), [], sentence));
  });
});
