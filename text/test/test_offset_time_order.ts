import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// 「N分後の」と書いた時刻（time-order の after）。後と書いたのに、その節で先に書いた最初の時刻より早い。例文はすべて自作。

const RULE = "time-order";

const findingsOf = (source: string, adapter: LanguageAdapter = ja): readonly string[] => namedRuleRun(RULE, source, adapter).findings;

const reportJa = (...lines: string[]): string => ["# 振り返り", "", "## 何が起きたか", "", ...lines.flatMap((line) => [line, ""])].join("\n");
const reportEn = (...lines: string[]): string => ["# Review", "", "## What happened", "", ...lines.flatMap((line) => [line, ""])].join("\n");

before(async () => {
  await ja.prepare?.({ pos: true });
});

describe("time-order (after): a time written as some minutes after, earlier than the section's first time", () => {
  it("is pointed at in Japanese and in English", () => {
    const ja1 = reportJa("4月3日の夜、印刷が止まったのは20:10で、戻ったのは翌日の0:20です。", "担当者が気づいたのは、止まってから15分後の19:55です。");
    assert.deepEqual(findingsOf(ja1), ["「15分後」と書いた「19:55」が、先に書いた「20:10」より早くなっています"]);
    const en1 = reportEn(
      "Printing stopped at 8:10 PM on April 3 and came back at 12:20 AM the next day.",
      "Staff noticed at 7:55 PM, 15 minutes after printing stopped.",
    );
    assert.deepEqual(findingsOf(en1, en), ["7:55 PM, written as 15 minutes after, is earlier than 8:10 PM written before it"]);
    const en2 = reportEn("Printing stopped at 8:10 PM.", "Two hours later, at 7:55 PM, staff noticed.");
    assert.deepEqual(findingsOf(en2, en).length, 1);
  });

  it("a time after the first one, a time without a stated offset, or one before it is not pointed at", () => {
    assert.deepEqual(findingsOf(reportJa("印刷が止まったのは20:10です。", "担当者が気づいたのは、15分後の20:25です。")), []);
    assert.deepEqual(findingsOf(reportJa("印刷が止まったのは20:10です。", "担当者が気づいたのは19:55です。")), []);
    assert.deepEqual(findingsOf(reportJa("印刷が止まったのは20:10です。", "その15分前の19:55に予兆がありました。")), []);
    assert.deepEqual(findingsOf(reportEn("Printing stopped at 8:10 PM.", "Staff noticed at 8:25 PM, 15 minutes after printing stopped."), en), []);
  });

  it("another section, another date, a time past midnight or the first time itself is not compared", () => {
    assert.deepEqual(
      findingsOf(["# 振り返り", "", "## 経過", "", "止まったのは20:10です。", "", "## 対応", "", "15分後の19:55に連絡しました。", ""].join("\n")),
      [],
    );
    assert.deepEqual(findingsOf(reportJa("4月3日、止まったのは20:10です。", "4月4日、15分後の19:55に連絡しました。")), []);
    assert.deepEqual(findingsOf(reportJa("止まったのは23:50です。", "その15分後の0:05に気づきました。")), []);
    assert.deepEqual(findingsOf(reportJa("開始の15分後の10:15に集まります。")), []);
  });
});
