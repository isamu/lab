import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";

// dangling-reference in English: the end of a run of sections written with "through". All text is self-written.

const AGREEMENT = ["# Rental agreement", "", "## 1. Fees", "", "The fee is due on the first day.", "", "## 2. Repairs", "", "The owner repairs the roof.", ""];

const danglingLabels = (sentence: string): string[] =>
  runRules(buildDocument("rental.md", [...AGREEMENT, "## 3. Term", "", sentence, ""].join("\n"), en), loadRules("en"), {}, true, "legal/contract")
    .findings.filter((finding) => finding.rule === "dangling-reference")
    .map((finding) => String(finding.values["label"]));

describe("dangling-reference: a run of sections written with through", () => {
  it("looks up the section the run ends at", () => {
    assert.deepEqual(danglingLabels("Sections 1 through 4 survive the end of this agreement."), ["4"]);
    assert.deepEqual(danglingLabels("Sections 1 and 2 through 5 survive the end of this agreement."), ["5"]);
    assert.deepEqual(danglingLabels("Section 2 through 6 survive."), []);
    assert.deepEqual(danglingLabels("Section 2 through 6, as amended, survive."), ["6"]);
  });

  it("says nothing of a run that ends at a section the document has", () => {
    assert.deepEqual(danglingLabels("Sections 1 through 3 survive the end of this agreement."), []);
  });

  it("leaves a run named with another document to that document", () => {
    assert.deepEqual(danglingLabels("Sections 12 through 15 of the Harbour Master Agreement apply to the boat."), []);
    assert.deepEqual(danglingLabels("Sections 1 and 12 through 15 of the Harbour Master Agreement apply to the boat."), []);
  });

  it("does not read a word that only starts with through, a dotted end or a count as a section", () => {
    assert.deepEqual(danglingLabels("Section 2 throughout 2030 applies."), []);
    assert.deepEqual(danglingLabels("Sections 1 through 9.5 apply."), []);
    assert.deepEqual(danglingLabels("The rent in Section 1 through 12 months is fixed."), []);
  });
});
