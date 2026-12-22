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

describe("agreement-slip — of after a number word", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: a count, a number word and of before a noun without a determiner", () => {
    assert.deepEqual(findingsOf("We process a few million of CI/CD jobs every month."), ["quantity a few million of"]);
    assert.deepEqual(findingsOf("They sold a dozen of eggs at the market."), ["quantity a dozen of"]);
    assert.deepEqual(findingsOf("One million of new users joined last year."), ["quantity One million of"]);
    assert.deepEqual(findingsOf("Several hundred of staff members signed it."), ["quantity Several hundred of"]);
  });

  it("valid: no of, of before a determiner, a pronoun or a possessive name, a plural number word, a rate and an amount of money", () => {
    const valid = [
      "We process a few million CI/CD jobs every month.",
      "A hundred of them came to the meeting.",
      "Two thousand of the users left in May.",
      "Several hundred of these were lost.",
      "A million of which were spam.",
      "A few thousand of Acme's customers wrote in.",
      "Millions of jobs ran overnight.",
      "Deaths per thousand of population fell.",
      "The storm caused nearly $3 billion of damage.",
      "The fund holds €2 million of debt.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
