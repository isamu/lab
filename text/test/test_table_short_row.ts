import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { loneShortRow } from "../packages/chaff/src/detectors/table-short-row.ts";

// table-row-overflow: the one row of a table that stops short of the header's columns. Self-written examples.

const overflow = (source: string, adapter = en): readonly string[] => namedRuleRun("table-row-overflow", `${source}\n`, adapter, "a.md").findings;

const TABLE = ["| Week | Release | Day | Note |", "| --- | --- | --- | --- |", "| 1 | 1 | 3 Jan | |", "| 15 | 1 | 12 Apr | Freeze |"];

describe("table-row-overflow: a lone short row", () => {
  it("reports the one row that writes fewer cells than the header and the other rows", () => {
    assert.deepEqual(overflow([...TABLE, "| 17 | 2 | 26 Apr |"].join("\n")), ["This row has 3 cells where the header and the other rows have 4"]);
    assert.deepEqual(overflow("| 週 | 版 | 日 |\n| --- | --- | --- |\n| 1 | 1 | 1月3日 |\n| 15 | 1 | 4月12日 |\n| 17 | 2 |", ja), [
      "この行はセルが 2 個で、見出しの行とほかの行の 3 列より少なくなっています",
    ]);
  });

  it("does not report a short row when other rows are short too, when it is the only body row, or when it holds one cell", () => {
    assert.deepEqual(overflow([...TABLE, "| 17 | 2 | 26 Apr |", "| 32 | 2 |"].join("\n")), []);
    assert.deepEqual(overflow("| A | B | C |\n| --- | --- | --- |\n| a | b |"), []);
    assert.deepEqual(overflow([...TABLE, "| 17 |"].join("\n")), []);
    assert.deepEqual(overflow("| A | B | C |\n| --- | --- | --- |\n| a | b | c |\n| a | b |"), []);
  });

  it("loneShortRow: the index of the one short row among full rows", () => {
    assert.equal(loneShortRow([4, 4, 3], 4), 2);
    assert.equal(loneShortRow([4, 3, 4, 4], 4), 1);
    assert.equal(loneShortRow([4, 3, 3], 4), undefined);
    assert.equal(loneShortRow([4, 4, 5], 4), undefined);
    assert.equal(loneShortRow([4, 4, 1], 4), undefined);
    assert.equal(loneShortRow([], 4), undefined);
  });
});
