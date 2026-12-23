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

describe("agreement-slip — a fixed phrase without its article", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: the phrase without the, before a determiner", () => {
    assert.deepEqual(findingsOf("Publishing in absence of a fix raises the risk."), ["article in absence of"]);
    assert.deepEqual(findingsOf("In event of a fire, leave by the stairs."), ["article In event of"]);
    assert.deepEqual(findingsOf("All rooms were cleaned, with exception of the kitchen."), ["article with exception of"]);
    assert.deepEqual(findingsOf("Fees are set on basis of the hours worked."), ["article on basis of"]);
  });

  it("valid: the phrase with the, before a bare noun, inside a longer phrase, or apart", () => {
    const valid = [
      "Publishing in the absence of a fix raises the risk.",
      "He did it in absence of mind.",
      "In the event of a fire, leave by the stairs.",
      "The rest stayed in absence; of the guests, none came back.",
      "Fees are set on a basis of trust.",
      "For purposes of planning, a week has five days.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
