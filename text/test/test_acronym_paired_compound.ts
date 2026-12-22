import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { pairedCompoundSpans } from "../packages/chaff/src/detectors/acronym-paired-compound.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// undefined-acronym: two acronyms joined by a hyphen (QPV-HDK) in a paragraph that also writes them as a pair (QPV or HDK)
// are the pairing of the two, and the two carry the findings. Self-written text only.

const JOINERS = [",", "and", "or", "/", "や", "または"];
const compoundsIn = (source: string): string[] => pairedCompoundSpans(source, JOINERS).map((span) => source.slice(span.start, span.end));

describe("pairedCompoundSpans", () => {
  it("the joined form in a paragraph that writes the two as a pair, in either order and across sentences", () => {
    assert.deepEqual(compoundsIn("Use QPV or HDK. A QPV-HDK hybrid also works."), ["QPV-HDK"]);
    assert.deepEqual(compoundsIn("Use HDK and QPV.\nA QPV-HDK hybrid also works."), ["QPV-HDK"]);
    assert.deepEqual(compoundsIn("QPVまたはHDKを使う。QPV-HDKの組も使える。"), ["QPV-HDK"]);
  });

  it("not when the pair is in another paragraph, not paired, or the joined form has three parts", () => {
    assert.deepEqual(compoundsIn("Use QPV or HDK.\n\nA QPV-HDK hybrid also works."), []);
    assert.deepEqual(compoundsIn("The QPV-HDK link joins the QPV gate and the HDK store."), []);
    assert.deepEqual(compoundsIn("Use QPV or HDK or ZRT. A QPV-HDK-ZRT chain works."), []);
    assert.deepEqual(compoundsIn("Use QPV or HDKS. A QPV-HDK hybrid works."), []);
    assert.deepEqual(pairedCompoundSpans("Use QPV or HDK. A QPV-HDK hybrid.", []), []);
    assert.deepEqual(compoundsIn(""), []);
  });
});

describe("undefined-acronym: a joined pair of acronyms the paragraph also writes as a pair", () => {
  it("en: the two parts are reported, the joined form is not", () => {
    const source = "# Samples\n\nThe kit takes QPV or HDK. In addition, a QPV-HDK hybrid also works.\n";
    assert.deepEqual(reportedAcronyms(en, source), ["QPV", "HDK"]);
  });

  it("en: the joined form still counts where the paragraph does not pair the two", () => {
    const source = "# Links\n\nThe QPV-HDK link joins the QPV gate and the HDK store.\n";
    assert.deepEqual(reportedAcronyms(en, source), ["QPV-HDK", "QPV", "HDK"]);
  });

  it("ja: QPVまたはHDK と QPV-HDK", () => {
    assert.deepEqual(reportedAcronyms(ja, "# 試料\n\nQPVまたはHDKを使う。QPV-HDKの組も使える。\n"), ["QPV", "HDK"]);
  });
});
