import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// A total row's percentage that lies within the rows' percentages is the ratio of the totals (a year-on-year ratio, a
// margin), an average of the rows, never their sum: a sum of positive shares is larger than each of them.

const found = (source: string, adapter: LanguageAdapter, language: string): string[] =>
  runRules(buildDocument("t.md", source, adapter), loadRules(language), { "total-mismatch": "normal" }, false, "business/report")
    .findings.filter((finding) => finding.rule === "total-mismatch")
    .map((finding) => `${String(finding.values["written"])}≠${String(finding.values["sum"])}`);

const jaTable = (...rows: string[]): string => ["# 支店別の実績", "", "| 支店 | 売上（万円） | 前年比 |", "| --- | --- | --- |", ...rows, ""].join("\n");
const enTable = (...rows: string[]): string => ["# Results", "", "| Branch | Sales ($k) | Margin |", "| --- | --- | --- |", ...rows, ""].join("\n");

describe("total-mismatch: a column of ratios", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
    await en.prepare?.({ pos: true });
  });

  it("leaves a total row's ratio alone when it lies within the rows' ratios", () => {
    assert.deepEqual(found(jaTable("| 北支店 | 620 | 104.5% |", "| 南支店 | 380 | 93.0% |", "| 合計 | 1,000 | 100.0% |"), ja, "ja"), []);
    assert.deepEqual(found(enTable("| North | 620 | 12.5% |", "| South | 380 | 8.0% |", "| Total | 1,000 | 10.8% |"), en, "en"), []);
  });

  it("still checks the amounts of the same table", () => {
    assert.deepEqual(found(jaTable("| 北支店 | 620 | 104.5% |", "| 南支店 | 380 | 93.0% |", "| 合計 | 1,100 | 100.0% |"), ja, "ja"), ["1,100≠1,000"]);
  });

  it("still checks a share column whose total is larger than every row", () => {
    const shares = (total: string): string =>
      ["# 構成", "", "| 品目 | 構成比 |", "| --- | --- |", "| 部品 | 60% |", "| 工賃 | 30% |", "| 送料 | 15% |", `| 合計 | ${total} |`, ""].join("\n");
    assert.deepEqual(found(shares("100%"), ja, "ja"), ["100%≠105%"]);
    assert.deepEqual(found(shares("105%"), ja, "ja"), []);
  });
});
