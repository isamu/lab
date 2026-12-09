import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// 障害報告書と振り返りの再発防止策の期限が、頭の日付より前（due-before-issue の record）。例文はすべて自作。

const RULE = "due-before-issue";

const findingsOf = (source: string, adapter = ja): readonly string[] => namedRuleRun(RULE, source, adapter).findings;

const JA_TABLE = (due: string): string => `| 対策 | 担当 | 期限 |\n| --- | --- | --- |\n| 監視の閾値を見直す | 監視チーム | ${due} |`;
const EN_TABLE = (due: string): string => `| Action | Owner | Due |\n| --- | --- | --- |\n| Review the alert threshold | Monitoring team | ${due} |`;

const jaReport = (title: string, head: string, heading: string, body: string): string =>
  `# ${title}：受付画面の停止\n\n${head}\n\n## 概要\n\n受付画面が開けなくなりました。\n\n## ${heading}\n\n${body}\n`;
const enReport = (title: string, head: string, heading: string, body: string): string =>
  `# ${title}: Sign-up Page Down\n\n${head}\n\n## Summary\n\nThe sign-up page did not open.\n\n## ${heading}\n\n${body}\n`;

const JA_EXPECTED = "対策の期限（2026年9月10日）が、文書の頭の日付（2026年9月15日）より前です";
const EN_EXPECTED = "The follow-up action's due date September 10, 2026 is before the document's date September 15, 2026";

describe("due-before-issue: 再発防止策の期限が障害の報告の日付より前", () => {
  it("障害報告書の再発防止策の表の期限が発生日より前なら指す", () => {
    assert.deepEqual(findingsOf(jaReport("障害報告書", "発生日：2026年9月15日", "再発防止策", JA_TABLE("2026年9月10日"))), [JA_EXPECTED]);
    assert.deepEqual(findingsOf(enReport("Incident Report", "Incident date: September 15, 2026", "Follow-up actions", EN_TABLE("September 10, 2026")), en), [
      EN_EXPECTED,
    ]);
  });

  it("振り返りの箇条書きの期限を作成日と比べる", () => {
    const jaList = "- 手順書を見直す（期限：2026年9月10日）\n- 通知を増やす（期限：2026年10月1日）";
    assert.deepEqual(findingsOf(jaReport("振り返り", "作成日：2026年9月15日", "これからの対策", jaList)), [JA_EXPECTED]);
    const enList = "- Review the runbook (due September 10, 2026)\n- Add an alert (due October 1, 2026)";
    assert.deepEqual(findingsOf(enReport("Postmortem", "Written: September 15, 2026", "What we will do", enList), en), [EN_EXPECTED]);
  });

  it("期限が頭の日付と同じか後なら言わない", () => {
    assert.deepEqual(findingsOf(jaReport("障害報告書", "発生日：2026年9月15日", "再発防止策", JA_TABLE("2026年9月30日"))), []);
    assert.deepEqual(findingsOf(enReport("Incident Report", "Incident date: September 15, 2026", "Follow-up actions", EN_TABLE("September 15, 2026")), en), []);
  });

  it("題が報告でも振り返りでもない文書、対策の節の外の期限は言わない", () => {
    assert.deepEqual(findingsOf(jaReport("作業計画", "作成日：2026年9月15日", "再発防止策", JA_TABLE("2026年9月10日"))), []);
    assert.deepEqual(findingsOf(enReport("Project Plan", "Written: September 15, 2026", "Follow-up actions", EN_TABLE("September 10, 2026")), en), []);
    assert.deepEqual(findingsOf(jaReport("障害報告書", "発生日：2026年9月15日", "経過", JA_TABLE("2026年9月10日"))), []);
    assert.deepEqual(findingsOf(enReport("Incident Report", "Incident date: September 15, 2026", "Timeline", EN_TABLE("September 10, 2026")), en), []);
  });

  it("議事録は今までどおり会議の日と比べ、二度は言わない", () => {
    const minutes = `# 障害の振り返り会 議事録\n\n日時：2026年9月15日\n\n## 宿題\n\n${JA_TABLE("2026年9月10日")}\n`;
    assert.deepEqual(findingsOf(minutes), ["宿題の期限（2026年9月10日）が、会議の日（2026年9月15日）より前です"]);
  });
});
