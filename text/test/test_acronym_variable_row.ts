import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { layoutAcronyms } from "../packages/chaff/src/detectors/acronym-layout.ts";

// undefined-acronym: a table of variables explains the parts of a joined name (BRT.DPT | berth depth) by a clipped word each.
// Self-written.

const known = (source: string): string[] => [...layoutAcronyms(source)];

describe("layoutAcronyms: a row of a table of variables", () => {
  const explained: readonly (readonly [string, readonly string[]])[] = [
    ["| BRT.DPT | berth depth |", ["BRT", "DPT"]],
    ["   | BRT.DPT  | berth depth at low tide      |", ["BRT", "DPT"]],
    ["| `BRT_DPT` | Berth depth |", ["BRT", "DPT"]],
    ["| BRT.QUE.LEN | berth queue length |", ["BRT", "QUE", "LEN"]],
  ];
  explained.forEach(([row, parts]) => {
    it(`valid: ${row}`, () => {
      assert.deepEqual(known(row), parts);
    });
  });

  const unexplained: readonly string[] = [
    "| BRT.DPT | berth width |",
    "| BRT.DPT | depth of the berth |",
    "| BRT.DPT | the berth's planned depth |",
    "| BRT.DPT | BRT DPT |",
    "| DPT | depth |",
    "| BRT.DPT | |",
    "BRT.DPT berth depth",
    "| see BRT.DPT | berth depth |",
    "| brt.dpt | berth depth |",
    "",
  ];
  unexplained.forEach((row) => {
    it(`invalid: ${JSON.stringify(row)}`, () => {
      assert.deepEqual(known(row), []);
    });
  });

  it("reads a long row without trouble", () => {
    assert.deepEqual(known(`| ${"BRT.".repeat(5000)}DPT | ${"berth ".repeat(5000)}|`), []);
  });
});

describe("undefined-acronym: a part of a variable's name", () => {
  const table = "| Variable | Description |\n| --- | --- |\n| BRT.DPT | berth depth |\n";
  it("valid: the parts a table explains are not reported in the prose", () => {
    assert.deepEqual(reportedAcronyms(en, `# Log\n\nThe clerk reads the DPT field first.\n\n${table}`), []);
  });
  it("invalid: letters no row explains are reported", () => {
    assert.deepEqual(reportedAcronyms(en, `# Log\n\nThe clerk reads the QPV field first.\n\n${table}`), ["QPV"]);
  });
});
