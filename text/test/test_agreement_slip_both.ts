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

describe("agreement-slip — both before three things", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: both, then three noun phrases that each open with a determiner", () => {
    assert.deepEqual(findingsOf("The plan covers both the main office, the two shops, and the old depot."), ["both both the main office, the two shops, and"]);
    assert.deepEqual(findingsOf("Both the desk app of Acme, our web tools, and the phone app need tests."), [
      "both Both the desk app of Acme, our web tools, and",
    ]);
  });

  it("valid: two things, an aside in commas, items without determiners, and no comma before and", () => {
    const valid = [
      "The plan covers both the main office and the two shops.",
      "Both the buyer, who pays, and the seller sign.",
      "The plan covers both the office, as planned, and the shops.",
      "We hired both cooks, waiters, and cleaners.",
      "Both the office and the shops, and the depot too, were sold.",
      "The plan covers the main office, the two shops, and the old depot.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
