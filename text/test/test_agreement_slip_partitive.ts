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

describe("agreement-slip — one of the ... with a plural verb", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: one of / each of a plural noun, as the subject, with a plural verb", () => {
    assert.deepEqual(findingsOf("Only one of the access rules need to be met."), ["partitive one of the access rules need"]);
    assert.deepEqual(findingsOf("One of the reviewers have approved the change."), ["partitive One of the reviewers have"]);
    assert.deepEqual(findingsOf("At least one of the reviewers have approved it."), ["partitive one of the reviewers have"]);
    assert.deepEqual(findingsOf("Each of the members are listed below."), ["partitive Each of the members are"]);
    assert.deepEqual(findingsOf("If one of these values are missing, the call fails."), ["partitive one of these values are"]);
  });

  it("valid: a singular verb, a head before one of, a relative clause, a subjunctive after that", () => {
    const valid = [
      "Only one of the access rules needs to be met.",
      "One of the key reasons was cost.",
      "Results of one of the tests show a gap.",
      "Pick one of the choices below.",
      "It is one of the tools that need care.",
      "One of the things people need is time.",
      "The law requires that one of the parties be present.",
      "One of the objects, as a rule, needs it.",
      "Each of the signatories hereto agrees to the terms.",
      "The firm and each of its partners are liable.",
      "Either the buyer or one of its agents are to sign.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
