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

describe("agreement-slip — a plural subject with a singular verb", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: a plural noun opening a clause, then a singular verb, an aside in dashes, or an of phrase", () => {
    assert.deepEqual(findingsOf("Graduation criteria is in place."), ["subject Graduation criteria is"]);
    assert.deepEqual(findingsOf("- [ ] (R) Graduation criteria is in place"), ["subject Graduation criteria is"]);
    assert.deepEqual(findingsOf("The results shows a clear gap."), ["subject The results shows"]);
    assert.deepEqual(findingsOf("We charge less if the circumstances of the sale meets the rules."), ["subject the circumstances of the sale meets"]);
    assert.deepEqual(findingsOf("The technical aspects—for example, the release tooling—reflects a small part."), [
      "subject The technical aspects—for example, the release tooling—reflects",
    ]);
    assert.deepEqual(findingsOf("Our new services was launched in May."), ["subject Our new services was"]);
  });

  it("valid: a plural verb, amounts and kinds, fields, names, a singular determiner, and nouns read as modifiers", () => {
    const valid = [
      "Graduation criteria are in place.",
      "The results of the tests show a gap.",
      "Years of experience is required.",
      "Two weeks is enough.",
      "Lots of work is done.",
      "Two-thirds of the budget is spent.",
      "Statistics is a field of study.",
      "Economics is hard.",
      "That criteria is vague.",
      "The news is good.",
      "The means of transport is the bus.",
      "The sales team meets weekly.",
      "Our sales leads are strong.",
      "What the customer needs is time.",
      "Customer needs change quickly.",
      "Terms of Use is updated yearly.",
      "Setting clear, measurable targets allows teams to plan.",
      "What steps is the agency taking?",
      "The terms of trade index is a ratio.",
      "Growth in final purchases (PDFP) has risen.",
      "Moving old files takes time.",
      "Read this way, the “risk” the rule targets becomes wider.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
