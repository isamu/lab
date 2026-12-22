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

describe("agreement-slip — the verb after a modal", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: a past form or a participle right after a modal, or after a modal and an adverb", () => {
    assert.deepEqual(findingsOf("A message will sent to every subscriber."), ["modal will sent"]);
    assert.deepEqual(findingsOf("Reservations can only made online."), ["modal can only made"]);
    assert.deepEqual(findingsOf("The supplier must notified the buyer in writing."), ["modal must notified"]);
    assert.deepEqual(findingsOf("They will not sent the form."), ["modal will not sent"]);
    assert.deepEqual(findingsOf("This change will produced better results."), ["modal will produced"]);
    assert.deepEqual(findingsOf("The board can makes rules for members."), ["modal can makes"]);
  });

  it("invalid: a third-person verb after a modal that opens the sentence and its subject", () => {
    assert.deepEqual(findingsOf("Should Acme materially amends these terms, it will tell you."), ["modal Should Acme materially amends"]);
    assert.deepEqual(findingsOf("Should the Customer fails to pay, the supplier may stop."), ["modal Should the Customer fails"]);
    assert.deepEqual(findingsOf("Should she decides to leave, tell the office."), ["modal Should she decides"]);
    assert.deepEqual(findingsOf("Could Acme Corp provides the parts?"), ["modal Could Acme Corp provides"]);
  });

  it("valid: the plain form, be or have between, a modal that opens a question, and a modal read as a noun", () => {
    const valid = [
      "A message will be sent to every subscriber.",
      "Reservations can only be made online.",
      "The supplier must have notified the buyer.",
      "Can sent items be recovered?",
      "Your will shall be read aloud.",
      "The report may well change.",
      "He would rather you left early.",
      "The trash can lids were sent back.",
      "In May released versions were frozen.",
      "How should shared budgets be split?",
      "How could wishes be granted?",
      "A promise the vendor will not back misleads buyers.",
      "The minister must lay the report before the council.",
      "Her expressed will was respected.",
      "Should Acme materially amend these terms, it will tell you.",
      "Should the system logs show errors, call the desk.",
      "Should GitHub Actions fail, retry the job.",
      "Should GitHub users receive notifications?",
      "Will Smith stars in the film.",
      "May Jones signs the form.",
      "Should the members agree, the plan proceeds.",
    ];
    valid.forEach((text) => assert.deepEqual(findingsOf(text), [], text));
  });
});
