import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { quotedCodeListSpans } from "../packages/chaff/src/detectors/quoted-code-list.ts";

// undefined-acronym and codes that a sentence gives their names in a quoted list ("QN" for North Quay, "QS" for South
// Quay): each code is defined where it stands. The sentences are self-written.

before(async () => {
  await en.prepare?.({ pos: true });
});

const JOINERS = ["for", "for the", "is used for", "is used for the"];
const codesIn = (text: string): string[] => quotedCodeListSpans(text, JOINERS).map((span) => text.slice(span.start, span.end));

describe("quotedCodeListSpans", () => {
  it("covers each quoted code of a list that names what each stands for", () => {
    assert.deepEqual(codesIn("The code gives the dock (“QN” for North Quay, “QS” for South Quay and “WB” for West Basin), then a number."), ["QN", "QS", "WB"]);
    assert.deepEqual(codesIn('Use "QN" for North Quay or "QS" for South Quay.'), ["QN", "QS"]);
    assert.deepEqual(codesIn("“QN” is used for the North Quay (and its slips), “QS” for the South Quay."), ["QN", "QS"]);
  });

  it("does not cover one quoted code alone, a code not in quotes, or a name in lower case", () => {
    assert.deepEqual(codesIn("Use “QN” for North Quay."), []);
    assert.deepEqual(codesIn("Use QN for North Quay and QS for South Quay."), []);
    assert.deepEqual(codesIn("Ask “QN” for help and “QS” for advice."), []);
    assert.deepEqual(codesIn("Use “QN” for North Quay.\n\nUse “QS” for South Quay."), []);
    assert.deepEqual(quotedCodeListSpans("“QN” for North Quay, “QS” for South Quay", []), []);
    assert.deepEqual(codesIn(""), []);
  });
});

describe("undefined-acronym and a quoted code list", () => {
  it("does not report the codes the list defines, and still reports another acronym", () => {
    const source = "The LRK code gives the dock (“QN” for North Quay, “QS” for South Quay), then a number.\n";
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["LRK"]);
  });

  it("still reports a quoted code that has no name after it", () => {
    const source = "Write “QN” or “QS” on the form, “WB” for West Basin.\n";
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["QN", "QS", "WB"]);
  });
});
