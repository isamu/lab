import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { dottedLegalFormSpans } from "../packages/chaff/src/detectors/acronym-name.ts";

// undefined-acronym and a legal form after another one written with dots (Harbour Credit, S. de R.L. SOFOM): the sentence
// splitter may end a sentence at the dots, so the form is read on the whole text. Self-written.

const FORMS = ["SOFOM", "LLC", "SA"];
const forms = (source: string): string[] => dottedLegalFormSpans(source, FORMS).map((span) => source.slice(span.start, span.end));

describe("dottedLegalFormSpans", () => {
  it("valid: a legal form right after one written with dots, with or without a comma", () => {
    assert.deepEqual(forms("Harbour Credit, S. de R.L. SOFOM, under the deed"), ["SOFOM"]);
    assert.deepEqual(forms("Harbour Credit, S. de R.L., SOFOM"), ["SOFOM"]);
    assert.deepEqual(forms("Quay Holdings B.V. LLC"), ["LLC"]);
  });

  it("invalid: a sentence's end on capitals with one dot, a word that is not a form, a form joined to more letters", () => {
    assert.deepEqual(forms("It was filed by the QPV. SA staff agreed."), []);
    assert.deepEqual(forms("Harbour Credit, S. de R.L. QPV"), []);
    assert.deepEqual(forms("Harbour Credit, S. de R.L. SOFOMX"), []);
    assert.deepEqual(forms("Harbour Credit, S. de R.L.\nSOFOM"), []);
  });

  it("invalid: no forms, empty text", () => {
    assert.deepEqual(dottedLegalFormSpans("Harbour Credit, S. de R.L. SOFOM", []), []);
    assert.deepEqual(forms(""), []);
  });
});

describe("undefined-acronym: a legal form after one written with dots", () => {
  it("valid: the form is not reported where the sentence splitter cuts at the dots", () => {
    assert.deepEqual(reportedAcronyms(en, "# Loans\n\nThe loan is with Harbour Credit, S. de R.L. SOFOM, under the deed. The QPV desk signs.\n"), ["QPV"]);
  });

  it("invalid: the same letters alone are still reported", () => {
    assert.deepEqual(reportedAcronyms(en, "# Loans\n\nThe SOFOM desk signs.\n"), ["SOFOM"]);
  });
});
