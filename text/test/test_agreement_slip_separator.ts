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

describe("agreement-slip — a run-in list item with no separator before it", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: every item but one follows a semicolon, and that one follows a word", () => {
    assert.deepEqual(
      findingsOf(
        "You agree: (i) not to sell the tools; (ii) that you pay for use; (iii) to help us in any way (iv) to train users; and (v) to name one admin.",
      ),
      ["separator way (iv)"],
    );
    assert.deepEqual(findingsOf("The buyer shall (a) pay the fee; (b) keep the goods dry (c) insure the goods; and (d) report any loss."), [
      "separator dry (c)",
    ]);
  });

  it("valid: every item after a semicolon, commas throughout, few items, a reference, and items out of order", () => {
    const valid = [
      "You agree: (i) not to sell the tools; (ii) that you pay for use; (iii) to help us; and (iv) to train users.",
      "The buyer shall (a) pay the fee, (b) keep the goods dry, (c) insure them and (d) report any loss.",
      "The buyer shall (a) pay the fee; (b) keep the goods dry (c) insure them.",
      "The buyer shall (a) pay the fee; (b) act under clause (e) below; (c) insure them; and (d) report any loss.",
      "The buyer shall (a) pay the fee; (b) keep the goods dry, (c) insure them; and (d) report any loss.",
      "The buyer shall (a) pay the fee; (b) keep the goods dry; (c) insure them and (d) report any loss.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
