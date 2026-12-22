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

describe("agreement-slip — a verb after be able without to", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: be able and a plain verb, or a noun that is also a verb, with no to", () => {
    assert.deepEqual(findingsOf("We are able identify the images."), ["able are able identify"]);
    assert.deepEqual(findingsOf("Staff must be able plan ahead."), ["able be able plan"]);
  });

  it("valid: to after able, an adverb or a comma between, able as an adjective", () => {
    const valid = [
      "We are able to identify the images.",
      "You will be able ultimately to win.",
      "She was able, in the end, to go.",
      "Teams were able and willing.",
      "He is able enough.",
      "They are able people.",
      "An able plan wins.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
