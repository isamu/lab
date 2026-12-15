import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { dateGroups, datesIn } from "../packages/chaff/src/date-format.ts";

// 時刻の付いた日付（タイムスタンプ）は、暦の日付と別に比べる（date-format-consistency）。例文はすべて自作。

const mixed = (source: string, adapter = en, path = "a.md"): readonly string[] =>
  namedRuleRun("date-format-consistency", `${source}\n`, adapter, path).findings;

const WORDS = { months: ["June", "March", "Apr"], eras: [] };
const groupsOf = (text: string): string[][] => dateGroups(text, datesIn(text, WORDS)).map((group) => group.map((date) => date.written));

/** A plain-text spec: day-month dates in the prose, and the examples' timestamps written month-day with a clock time. */
const SPEC = [
  "   The counter starts at midnight, 3 March 1990, and the second",
  "   clock at midnight 1 Apr 2001.  The rollover falls after 2099-12-31.",
  "",
  "Appendix A.  Examples",
  "",
  "   The example time is Monday, June 5, 2023 3:04:05 PM UTC.",
  "",
  "   Another example uses Monday, June 5, 2023 3:04:05.000 PM UTC.",
  "",
  "   A third example uses the value 0x1F (Monday, June",
  "   5, 2023 3:04:05 PM UTC).",
].join("\n");

describe("date-format-consistency: timestamps", () => {
  it("a timestamp's date is not compared with the calendar dates of the prose", () => {
    assert.deepEqual(mixed(SPEC, en, "spec.txt"), ['The date "2099-12-31" is written differently from 2 other dates in the document (such as "3 March 1990")']);
  });

  it("dates followed by a clock time form their own group", () => {
    assert.deepEqual(groupsOf("We met on 3 March 1990. The log reads June 5, 2023 3:04 and June 5, 2023, 15:04:05."), [
      ["3 March 1990"],
      ["June 5, 2023", "June 5, 2023"],
    ]);
    assert.deepEqual(groupsOf("Opened 2023-06-05 15:04 and closed 2023-06-06 09:30:00.5."), [["2023-06-05", "2023-06-06"]]);
  });

  it("a number that is not a clock time after the date keeps it in the prose", () => {
    assert.deepEqual(groupsOf("On June 5, 2023 12 people came; on 3 March 1990 3.5 tons arrived."), [["June 5, 2023", "3 March 1990"]]);
    assert.deepEqual(groupsOf("Since 00:00, 3 March 1990, and 1 Apr 2001."), [["3 March 1990", "1 Apr 2001"]]);
  });

  it("a lone timestamp has no style of its own and is compared with the prose dates", () => {
    const agenda = "The meeting runs on 2026-07-20, 2026-07-21 and 2026-07-22. Proposals are due by July 10th 2026 10:00 UTC.";
    assert.deepEqual(mixed(agenda), ['The date "July 10th 2026" is written differently from 3 other dates in the document (such as "2026-07-20")']);
    assert.deepEqual(groupsOf("We met on 3 March 1990. The log reads June 5, 2023 3:04 and 2023-06-06 4:05."), [
      ["3 March 1990", "June 5, 2023", "2023-06-06"],
    ]);
  });

  it("timestamps mixed among themselves are still reported", () => {
    const log = "Started June 5, 2023 3:04 PM. Paused June 6, 2023 9:10 AM. Resumed 2023-06-07 10:00. Ended June 8, 2023 4:00 PM.";
    assert.deepEqual(mixed(log), ['The date "2023-06-07" is written differently from 3 other dates in the document (such as "June 5, 2023")']);
  });

  it("Japanese: a date with a clock time is compared apart from the prose dates", () => {
    assert.deepEqual(mixed("申込は2026年10月2日に始まり、2026年10月9日に締め切ります。記録: 2026/10/16 10:00、2026/10/17 9:30。", ja), []);
    assert.deepEqual(mixed("申込は2026年10月2日に始まり、2026年10月9日に締め切ります。結果は2026/10/16に通知します。", ja).length, 1);
  });
});
