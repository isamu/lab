import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

const RULES = loadRules("en");

const findingsOf = (source: string): string[] =>
  runRules(buildDocument("t.md", source, en), RULES, {}, true, "business/report")
    .findings.filter((finding) => finding.rule === "agreement-slip")
    .map((finding) => `${String(finding.variant)} ${String(finding.values["word"])}`);

describe("agreement-slip — of after no later than and a period", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: no later than, a number, a unit of time and of before a determiner", () => {
    assert.deepEqual(findingsOf("Send the files no later than 30 days of the start date."), ["deadline no later than 30 days of"]);
    assert.deepEqual(findingsOf("Pay the fee not later than ten business days of the invoice date."), ["deadline not later than ten business days of"]);
    assert.deepEqual(findingsOf("Reply no later than one week of its receipt."), ["deadline no later than one week of"]);
    assert.deepEqual(findingsOf("Report it no later than two (2) days of any outage."), ["deadline no later than two (2) days of"]);
  });

  it("valid: after or before, within, of before a bare noun, and no number", () => {
    const valid = [
      "Send the files no later than 30 days after the start date.",
      "Send the files within 30 days of the start date.",
      "Apply no later than 30 days before the end of the term.",
      "Staff qualify no later than six years of service.",
      "Send the files no later than the end of the month.",
      "It came no later than the days of the old king.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
