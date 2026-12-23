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

describe("agreement-slip — a comma after and, before the last name of a pair", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: a name, and, a comma and a last name that ends the sentence", () => {
    assert.deepEqual(findingsOf("You should know some Python and, Django."), ["and-comma Python and, Django"]);
    assert.deepEqual(findingsOf("We met with Lisbon and, Porto city staff."), ["and-comma Lisbon and, Porto"]);
    assert.deepEqual(findingsOf("Bring pens and, paper for the class."), ["and-comma pens and, paper"]);
  });

  it("valid: an aside in commas, an opening phrase after the comma, a clause after it and no comma", () => {
    const valid = [
      "You should know some Python and, of course, Django.",
      "You should know some Python and Django.",
      "He came and, frankly, left.",
      "I like tea and, above all coffee.",
      "Bring pens and, if possible paper.",
      "We sold the house and, Maria said, the car.",
      "Bring pens and, paper is optional.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
