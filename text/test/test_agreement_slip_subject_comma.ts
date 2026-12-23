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

describe("agreement-slip — a comma between the subject and its modal", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: a subject opening the sentence, a comma and a modal with its verb", () => {
    assert.deepEqual(findingsOf("Each party, may end this contract."), ["comma party, may"]);
    assert.deepEqual(findingsOf("Instead, some of the listed skills, may not be needed."), ["comma skills, may"]);
    assert.deepEqual(findingsOf("The two new heads of the board, will meet in May."), ["comma board, will"]);
    assert.deepEqual(findingsOf("All of the above, can be done later."), ["comma above, can"]);
  });

  it("valid: an aside in commas, an opening phrase, a name in apposition, a question and no modal", () => {
    const valid = [
      "The supplier, at its option, may end this contract.",
      "The results, however, may vary.",
      "Our team, which is small, can help.",
      "The company, Acme, will pay.",
      "In the future, the team may grow.",
      "Yes, may I ask a question?",
      "The plan, will it work?",
      "Each party may end this contract.",
      "The members, all of them, will meet.",
      "We sell apples, pears, and the other fruit, may I add.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
