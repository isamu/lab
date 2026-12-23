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

describe("agreement-slip — two sentences joined by a comma around however", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: a whole clause, however between commas, and a second whole clause", () => {
    assert.deepEqual(findingsOf("The team need not use the logos, however, any logo used by the team must be approved first."), ["splice logos, however, any"]);
    assert.deepEqual(findingsOf("Growth was slow this year, however, it is rising now."), ["splice year, however, it"]);
  });

  it("valid: however inside one clause, after an opening phrase or clause, before an object, or after a semicolon", () => {
    const valid = [
      "It is, however, the manager's job to teach.",
      "Several staff cited, however, the risk that prices could rise.",
      "When users buy code, however, they do not own it.",
      "In practice, however, there is no fixed date.",
      "The results, however, may vary.",
      "Growth was slow this year; however, it is rising now.",
      "Growth was slow this year. However, it is rising now.",
      "We sold the car, the boat, however, we kept.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
