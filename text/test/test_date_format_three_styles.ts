import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { dateMinority, type WrittenDate } from "../packages/chaff/src/date-format.ts";

// 三つ以上の書き方の混ざった日付（date-format-consistency）。少ないほうは書き方ごとに測る。例文はすべて自作。

const mixed = (source: string, adapter = en): readonly string[] => namedRuleRun("date-format-consistency", `${source}\n`, adapter).findings;

const date = (style: string, at: number): WrittenDate => ({ offset: at, written: `${style}${String(at)}`, style });
const dates = (style: string, from: number, count: number): WrittenDate[] => Array.from({ length: count }, (_, index) => date(style, from + index));
const oddOf = (all: readonly WrittenDate[], limit: number): readonly string[] | undefined => dateMinority(all, limit)?.odd.map((found) => found.written);

describe("dateMinority: three or more styles", () => {
  it("each style other than the commonest is measured on its own share, not summed with the others", () => {
    assert.deepEqual(oddOf([...dates("iso", 0, 4), ...dates("long", 4, 2), date("slash", 6)], 34), ["long4", "long5", "slash6"]);
  });

  it("a style used on purpose beside the commonest stays quiet while a stray third one is reported", () => {
    assert.deepEqual(oddOf([...dates("iso", 0, 5), ...dates("long", 5, 4), date("slash", 9)], 34), ["slash9"]);
  });

  it("two styles tied at the top are both used on purpose; a rarer third one is reported against the first of them", () => {
    const found = dateMinority([...dates("long", 0, 2), ...dates("dmy", 2, 2), date("slash", 4)], 34);
    assert.deepEqual(found, { odd: [date("slash", 4)], majority: date("long", 0), count: 2, total: 5 });
  });

  it("nothing when every style is tied, or every rarer style is over the limit", () => {
    assert.equal(dateMinority([date("iso", 0), date("long", 1), date("slash", 2)], 100), undefined);
    assert.equal(dateMinority([...dates("iso", 0, 3), ...dates("long", 3, 2), ...dates("slash", 5, 2)], 25), undefined);
  });
});

describe("date-format-consistency: 三つの書き方", () => {
  it("a document of day-month dates with month-day and slash dates added reports the added ones", () => {
    const source = [
      "Facilities team, 9 October 2026",
      "",
      "We compared the hours from 1 April 2026 to 30 September 2026. Entries open on October 2, 2026 and close on October 9, 2026; results go out on 10/16/2026.",
    ].join("\n");
    assert.deepEqual(mixed(source), [
      'The date "October 2, 2026" is written differently from 3 other dates in the document (such as "9 October 2026")',
      'The date "October 9, 2026" is written differently from 3 other dates in the document (such as "9 October 2026")',
      'The date "10/16/2026" is written differently from 3 other dates in the document (such as "9 October 2026")',
    ]);
  });

  it("二つの書き方を同じ数だけ使う文書でも、三つ目の書き方の日付は指す", () => {
    assert.deepEqual(mixed("受付は2026年10月2日と2026年10月3日、2026-10-04と2026-10-05、そして2026/10/06です。", ja), [
      "日付「2026/10/06」の書き方が、この文書のほかの日付（「2026年10月2日」など 2 箇所）と違います",
    ]);
  });
});
