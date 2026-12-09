import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { labelledSpanLengthMismatches } from "../packages/chaff/src/derived/labelled-span-length.ts";

// 始まりと終わりの時刻を書いた行と、その間の長さを書いた行が合わない（duration-mismatch の span-length）。例文はすべて自作。

const RULE = "duration-mismatch";

const findingsOf = (source: string, adapter = ja): readonly string[] => namedRuleRun(RULE, source, adapter).findings;

const listOf = (lines: readonly string[]): string => lines.map((line) => "- " + line).join("\n");
const jaReport = (lines: readonly string[]): string => `# 障害報告書\n\n## 概要\n\n${listOf(lines)}\n`;
const enReport = (lines: readonly string[]): string => `# Incident Report\n\n## Summary\n\n${listOf(lines)}\n`;

describe("duration-mismatch: ラベルを付けた始まりと終わりの時刻と、その間の長さ", () => {
  it("復旧時刻から発生時刻を引いた時間が影響時間と合わなければ指す", () => {
    assert.deepEqual(findingsOf(jaReport(["発生時刻：14:05", "検知時刻：14:12", "復旧時刻：15:47", "影響時間：1時間24分"])), [
      "14:05から15:47までは1時間42分のはずですが、1時間24分と書かれています",
    ]);
    assert.deepEqual(findingsOf(enReport(["Started: 2:05 PM", "Detected: 2:12 PM", "Resolved: 3:47 PM", "Duration: 1 hour 24 minutes"]), en), [
      "2:05 PM to 3:47 PM makes 1 hour 42 minutes, but 1 hour 24 minutes is written",
    ]);
  });

  it("分だけ、時間だけの長さも比べる", () => {
    assert.deepEqual(findingsOf(jaReport(["開始時刻：10:00", "終了時刻：10:45", "所要時間：40分"])), [
      "10:00から10:45までは45分のはずですが、40分と書かれています",
    ]);
    assert.deepEqual(findingsOf(enReport(["Start time: 9:00", "End time: 11:00", "Duration: 90 minutes"]), en), [
      "9:00 to 11:00 makes 2 hours, but 90 minutes is written",
    ]);
  });

  it("合っている長さは言わない", () => {
    assert.deepEqual(findingsOf(jaReport(["発生時刻：14:05", "復旧時刻：15:47", "影響時間：1時間42分"])), []);
    assert.deepEqual(findingsOf(enReport(["Started: 2:05 PM", "Resolved: 3:47 PM", "Duration: 102 minutes"]), en), []);
  });

  it("目安の長さ、単位より小さい差、日をまたぐ時刻、日付の違う時刻は言わない", () => {
    assert.deepEqual(findingsOf(jaReport(["発生時刻：14:05", "復旧時刻：15:47", "影響時間：約1時間半"])), []);
    assert.deepEqual(findingsOf(enReport(["Started: 2:05 PM", "Resolved: 3:47 PM", "Duration: about 1 hour 30 minutes"]), en), []);
    assert.deepEqual(findingsOf(jaReport(["発生時刻：14:05", "復旧時刻：15:47", "影響時間：2時間"])), []);
    assert.deepEqual(findingsOf(jaReport(["発生時刻：23:10", "復旧時刻：0:35", "影響時間：1時間"])), []);
    assert.deepEqual(findingsOf(jaReport(["発生時刻：2026年9月15日 14:05", "復旧時刻：2026年9月16日 10:00", "影響時間：1時間"])), []);
  });

  it("長さの語の無い行、遠く離れた時刻は言わない", () => {
    assert.deepEqual(findingsOf(jaReport(["発生時刻：14:05", "復旧時刻：15:47", "対応人数：3人"])), []);
    const far = ["発生時刻：14:05", "復旧時刻：15:47", ...Array.from({ length: 6 }, (_, index) => `項目${String(index + 1)}：あり`), "影響時間：1時間"];
    assert.deepEqual(findingsOf(jaReport(far)), []);
  });

  it("語の無い言語と空の入力", () => {
    const words = { start: [], end: [], length: [], approximate: [] };
    assert.deepEqual(labelledSpanLengthMismatches("発生時刻：14:05", [{ start: 5, end: 10, seconds: 50_700 }], [], [], words), []);
    assert.deepEqual(labelledSpanLengthMismatches("", [], [], [], { start: ["a"], end: ["b"], length: ["c"], approximate: [] }), []);
    assert.deepEqual(findingsOf(""), []);
  });
});
