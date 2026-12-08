import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { statedAt } from "../packages/chaff/src/detectors/acronym-statement.ts";

// undefined-acronym and three more ways to define letters in place: a sentence that says what they are (QPV is the Quay
// Port Village scheme), a description followed by the letters as its other name in brackets (the harbour log (or HARLOG)),
// and a quoted term with an equals sign ("QPV" = Quay Port Village). The sentences are self-written.

before(async () => {
  await en.prepare?.({ pos: true });
});

const stated = statedAt({ copulas: ["is", "is the", "is a", "is an"], alternatives: ["or"] });
const definedIn = (text: string, acronym: string): boolean => stated(text, acronym, text.indexOf(acronym));

describe("statedAt", () => {
  it("reads a sentence that says what the letters are, with an owner or an article before the name", () => {
    assert.ok(definedIn("QPV is the Quay Port Village scheme.", "QPV"));
    assert.ok(definedIn("- QPV is Lerwick’s Quay Port Village system, a model.", "QPV"));
    assert.ok(definedIn("QPV is Quay Port Village, run since 1990.", "QPV"));
    assert.ok(definedIn("A QPV is a Quiet Point of View.", "QPV"));
  });

  it("reads a description followed by the letters as its other name in brackets", () => {
    assert.ok(definedIn("The harbour log (or HARLOG) starts in 1900.", "HARLOG"));
    assert.ok(definedIn("The quay port village (or QPV) is old.", "QPV"));
  });

  it("does not read a name whose initials do not spell the letters, or a sentence about the letters", () => {
    assert.ok(!definedIn("QPV is the North Harbour scheme.", "QPV"));
    assert.ok(!definedIn("QPV is ready for use.", "QPV"));
    assert.ok(!definedIn("QPV is Quay Port.", "QPV"));
    assert.ok(!definedIn("The tide table (or QPV) starts in 1900.", "QPV"));
    assert.ok(!definedIn("The harbour log (QPV or HARLOG) starts in 1900.", "QPV"));
    assert.ok(!statedAt({ copulas: [], alternatives: [] })("QPV is the Quay Port Village scheme.", "QPV", 0));
  });
});

describe("undefined-acronym and the three forms", () => {
  it("does not report letters defined by a sentence, an (or X) bracket or a quoted equals sign", () => {
    const source = [
      "- QPV is Lerwick’s Quay Port Village system, a model. The QPV runs daily.",
      "- The harbour log (or HARLOG) starts in 1900. HARLOG is kept online.",
      "- “TWI” = Total Wave Index – an index of the season. The TWI is large.",
      "- The LRK office keeps them.",
      "",
    ].join("\n");
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["LRK"]);
  });

  it("still reports letters whose sentence does not spell them out", () => {
    const source = ["- QPV is the North Harbour scheme.", "- The tide table (or QRV) starts in 1900.", ""].join("\n");
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["QPV", "QRV"]);
  });
});
