import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// A number right after a word pointing ahead counts the list below whatever noun it counts (次の4地域, the following four
// regions), not only the nouns of count-counter. A number of days, months or years there is a span, not a count.

const RULE = "announced-count-mismatch";

const found = (source: string, adapter: LanguageAdapter = en): string[] =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), { [RULE]: "normal" }, false, "business/report")
    .findings.filter((finding) => finding.rule === RULE)
    .map((finding) => `${String(finding.values["phrase"])}/${String(finding.values["listed"])}`);

const doc = (lead: string, ...items: string[]): string => ["# Notice", "", lead, "", ...items, ""].join("\n");

const REGIONS = ["- 関東", "- 近畿", "- 九州"];
const EN_REGIONS = ["- US East", "- US West", "- Canada"];

describe("announced-count-mismatch: any noun counted right after a word pointing ahead", () => {
  it("a Japanese count with a noun of its own (4地域, 2社) after 次の or 以下の", () => {
    assert.deepEqual(found(doc("支払いが完了しなかったのは、次の4地域のお客さまです。", ...REGIONS), ja), ["4地域/3"]);
    assert.deepEqual(found(doc("支払いが完了しなかったのは、次の3地域のお客さまです。", ...REGIONS), ja), []);
    assert.deepEqual(found(doc("見積もりは以下の2社に依頼しました。", ...REGIONS), ja), ["2社/3"]);
  });

  it("an English count of a plural noun after following, with or without a colon at the end", () => {
    assert.deepEqual(found(doc("Customers in the following four regions could not complete their orders:", ...EN_REGIONS)), ["four regions/3"]);
    assert.deepEqual(found(doc("Customers in the following three regions could not complete their orders:", ...EN_REGIONS)), []);
    assert.deepEqual(found(doc("They went to the following three groups of customers:", "- Individual", "- Business")), ["three groups/2"]);
    assert.deepEqual(found(doc("They went to the following two groups of customers:", "- Individual", "- Business")), []);
  });

  it("a span of time, a date, a word that is no plural noun, and a number not right after the pointing word are no count", () => {
    assert.deepEqual(found(doc("次の3日間で、以下を進めます。", "- 設計", "- 実装"), ja), []);
    assert.deepEqual(found(doc("次の10月1日から、以下を変えます。", "- 料金", "- 窓口"), ja), []);
    assert.deepEqual(found(doc("次の2026年度は、以下を進めます。", "- 設計", "- 実装"), ja), []);
    assert.deepEqual(found(doc("Over the following three days we will:", "- Plan", "- Build")), []);
    assert.deepEqual(found(doc("Keep the following two in mind:", "- Speed")), []);
    assert.deepEqual(found(doc("The following was decided by four regions:", "- A", "- B")), []);
    assert.deepEqual(found(doc("Choose two of the following regions:", "- A", "- B", "- C")), []);
  });

  it("a kanji numeral inside a word (一方, 一部) and a number beside another number (1及び2) are no count", () => {
    assert.deepEqual(found(doc("期限までに、以下の一方もしくは両方を行ってください。", "- 申請する", "- 届け出る"), ja), []);
    assert.deepEqual(found(doc("日本国籍を有しない方は、次の1及び2以外の職に就きます。", "- 管理職", "- 公権力の行使"), ja), []);
  });
});
