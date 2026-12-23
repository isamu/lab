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
    .map((finding) => String(finding.values["word"]));

describe("agreement-slip — a number and a noun joined by a hyphen between the determiner and its noun", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: the noun after the compound does not agree", () => {
    assert.deepEqual(findingsOf("The shop sells a 3-room tents."), ["a 3-room tents"]);
    assert.deepEqual(findingsOf("We planned a two-day trips."), ["a two-day trips"]);
    assert.deepEqual(findingsOf("It takes a year for a 3-stage plans and 8 months for the rest."), ["a 3-stage plans"]);
    assert.deepEqual(findingsOf("We planned a 2-day guided tours."), ["a 2-day guided tours"]);
  });

  it("valid: nouns that agree, a longer noun phrase, a plural in the compound and a pair joined by and", () => {
    const kept = [
      "The shop sells a 3-room tent.",
      "We planned two-day trips.",
      "It is a 2-day sales event.",
      "Take a 5-minutes walk.",
      "It needs a 3-person sales and support team.",
      "Each 2-day trip costs 5 dollars.",
      "Only one of the 3-room tents is left.",
    ];
    assert.deepEqual(kept.flatMap(findingsOf), []);
  });
});
