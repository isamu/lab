import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

const RULES = loadRules("en");

/** The findings of a table whose second column holds the text, as line, variant and words. */
const inCell = (text: string): string[] =>
  runRules(buildDocument("t.md", `# Fields\n\n| Name | Meaning |\n| --- | --- |\n| key | ${text} |\n`, en), RULES, {}, true, "technical/spec")
    .findings.filter((finding) => finding.rule === "agreement-slip")
    .map((finding) => `${String(finding.line)} ${String(finding.variant)} ${String(finding.values["word"])}`);

describe("agreement-slip — table cells", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: a slip in a cell, on the cell's line", () => {
    assert.deepEqual(inCell("Lists the access rules. Only one of the access rules need to match."), ["5 partitive one of the access rules need"]);
    assert.deepEqual(inCell("Holds a significant changes."), ["5 number a significant changes"]);
  });

  it("valid: a cell with nothing wrong, code, and a note after a comma", () => {
    assert.deepEqual(inCell("Only one of the access rules needs to match."), []);
    assert.deepEqual(inCell("`one of the access rules need`"), []);
    assert.deepEqual(inCell("a string, must be unique"), []);
    assert.deepEqual(inCell("12"), []);
  });
});
