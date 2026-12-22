import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { widthIslands, widthOfMark } from "../packages/chaff/src/heading-number-width.ts";

// 見出しの番号の字の幅（全角と半角）が、並びの途中の一続きだけ違う所。例文はすべて自作。

const mixed = (headings: readonly string[], adapter = ja): readonly string[] =>
  namedRuleRun("heading-numbering-mix", ["# 題\n", ...headings.map((heading) => `${heading}\n\n本文。\n`)].join("\n"), adapter, "a.md").findings;

const numbered = (from: number, to: number, fullwidth: boolean): string[] =>
  Array.from({ length: to - from + 1 }, (_, at) => {
    const digits = String(from + at);
    const written = fullwidth ? digits.replace(/\d/gu, (digit) => String.fromCharCode(digit.charCodeAt(0) + 0xfee0)) : digits;
    return `## ${written}.  相談の例`;
  });

describe("heading-numbering-mix: 番号の字の幅", () => {
  it("半角の並びの途中の、全角の一続きを、その最初の見出しで言う", () => {
    assert.deepEqual(mixed([...numbered(1, 3, false), ...numbered(4, 9, true), ...numbered(10, 10, false)]), [
      "見出し「４.  相談の例」から 6 個の番号が、前後の兄弟の見出し（「1.  相談の例」など）と違う幅の字で書かれています",
    ]);
    assert.deepEqual(mixed(["## 1. Scope", "## ２. Terms", "## 3. Fees"], en), [
      'The headings from "２. Terms" (1) write their numbers in another width than the siblings before and after them ("1. Scope")',
    ]);
  });

  it("並びの端で幅が変わる所（１〜９は全角、10 からは半角）は書き方の決まりなので言わない", () => {
    assert.deepEqual(mixed([...numbered(1, 9, true), ...numbered(10, 11, false)]), []);
    assert.deepEqual(mixed([...numbered(1, 2, false), ...numbered(3, 5, true)]), []);
  });

  it("幅の揃った並びと、数字の無い番号は言わない", () => {
    assert.deepEqual(mixed(numbered(1, 5, true)), []);
    assert.deepEqual(mixed(numbered(1, 5, false)), []);
    assert.deepEqual(mixed(["## 第一章 背景", "## 第２章 方針", "## 第三章 課題"]), []);
  });

  it("widthOfMark: 算用数字の幅", () => {
    assert.equal(widthOfMark("4."), "half");
    assert.equal(widthOfMark("４．"), "full");
    assert.equal(widthOfMark("１0."), undefined);
    assert.equal(widthOfMark("第三章"), undefined);
    assert.equal(widthOfMark(undefined), undefined);
  });

  it("widthIslands: 兄弟の番号の並びで、前後と違う幅の一続き", () => {
    const heading = (mark: string): { depth: number; mark: string } => ({ depth: 2, mark });
    assert.deepEqual(widthIslands([heading("1."), heading("２."), heading("３."), heading("4.")]), [{ at: 1, count: 2, example: 0 }]);
    assert.deepEqual(widthIslands([heading("1."), heading("２."), heading("3."), heading("４."), heading("5.")]), [
      { at: 1, count: 1, example: 0 },
      { at: 3, count: 1, example: 0 },
    ]);
    assert.deepEqual(widthIslands([]), []);
    assert.deepEqual(widthIslands([heading("1."), heading("")]), []);
    assert.deepEqual(
      widthIslands([
        { depth: 2, mark: "1." },
        { depth: 3, mark: "２." },
        { depth: 2, mark: "3." },
      ]),
      [],
    );
  });
});
