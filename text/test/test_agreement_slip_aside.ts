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

describe("agreement-slip — an example after the subject that no comma closes", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: the verb follows the example with no comma", () => {
    assert.deepEqual(findingsOf("Some small shops, such as the bakery have already closed."), ["aside shops, such as the bakery have"]);
    assert.deepEqual(findingsOf("Several towns, including Kyoto and Nara are on the list."), ["aside towns, including Kyoto and Nara are"]);
    assert.deepEqual(findingsOf("The older models, such as the red bicycle can still be repaired."), ["aside models, such as the red bicycle can"]);
  });

  it("valid: a closed example, a clause about the example, and an example after the verb", () => {
    const kept = [
      "Some small shops, such as the bakery, have already closed.",
      "Some goods, such as the tools gardeners have in the shed, are taxed.",
      "Some records, such as the forms the clerk has, are kept.",
      "Visit the small shops, such as the bakery has in town.",
      "We sell garden goods, such as the rake is.",
      "Some small shops, such as the bakery, the florist and the bank have closed.",
      "Shops such as the bakery have closed.",
    ];
    assert.deepEqual(kept.flatMap(findingsOf), []);
  });
});
