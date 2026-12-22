import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { definedNameSpans } from "../packages/chaff/src/detectors/acronym-defined-name.ts";
import { fixedShapeSpans } from "../packages/chaff/src/detectors/acronym-fixed-shape.ts";
import { layoutAcronyms } from "../packages/chaff/src/detectors/acronym-layout.ts";

// undefined-acronym: capitals explained by the place they stand in. Self-written.

const textsOf = (source: string, spans: readonly { readonly start: number; readonly end: number }[]): string[] =>
  spans.map((span) => source.slice(span.start, span.end));

const WORDS = { instruments: ["SI"], letteredLabels: ["Regulation"], eras: ["AD", "BC"], operators: ["AND", "OR"], legalForms: ["LLC"] };
const shapes = (source: string): string[] => textsOf(source, fixedShapeSpans(source, WORDS));

describe("fixedShapeSpans", () => {
  const cases: readonly (readonly [string, readonly string[]])[] = [
    ["under the Quay Order (SI 2031/412) today", ["SI 2031/412"]],
    ["as Regulation QQ says", ["QQ"]],
    ["as Regulation\n   QQ says", ["QQ"]],
    ["built in 312 BC; rebuilt", ["BC"]],
    ['find "tide table" OR "tide chart"', ["OR"]],
    ["paid to Reed & Co. LLC, whose", ["LLC"]],
    ["deposit No. QPV#8756, and", ["QPV#8756"]],
    ["see factsheet QP/FS1a.", ["QP/FS1a"]],
    ["SI units, the SI team", []],
    ["Regulation QPV says", []],
    ["the AD team", []],
    ["the OR staff", []],
    ["LLC alone", []],
    ["QPV/HC", []],
    ["", []],
  ];
  cases.forEach(([source, expected]) => {
    it(JSON.stringify(source), () => {
      assert.deepEqual(shapes(source), expected);
    });
  });
  it("finds nothing without the lexicons' words but the codes", () => {
    const none = { instruments: [], letteredLabels: [], eras: [], operators: [], legalForms: [] };
    assert.deepEqual(fixedShapeSpans("SI 2031/412, Regulation QQ, 312 BC", none), []);
  });
});

describe("layoutAcronyms", () => {
  const known = (source: string): string[] => [...layoutAcronyms(source)];
  it("a row of a list of abbreviations in columns", () => {
    assert.deepEqual(known("   QPV           Quay Port Village\n\n   HC            Harbour Clerk\n"), ["QPV", "HC"]);
  });
  it("an indented entry that opens with the name and its letters", () => {
    assert.deepEqual(known("      Harbour Clerk (HC): The person who keeps the log.\n"), ["HC"]);
  });
  it("not a row whose words do not spell the letters, nor one space", () => {
    assert.deepEqual(known("   QPV           Harbour notes\nQPV Quay Port Village\n      Harbour notes (HC): The person.\n"), []);
    assert.deepEqual(known(""), []);
  });
});

describe("definedNameSpans", () => {
  const found = (source: string): string[] => textsOf(source, definedNameSpans(source, ["means"]));
  it("letters written only inside the defined name", () => {
    assert.deepEqual(found('Reed (the "QPV Harbour Company") pays. QPV Harbour Company signs.'), ["QPV", "QPV"]);
    assert.deepEqual(found("insurance (collectively, “D&O Cover”) and D&O Cover."), ["D&O", "D&O"]);
    assert.deepEqual(found('"QPV Act" means the act. The QPV Act holds.'), ["QPV", "QPV"]);
  });
  it("a name the bracket defines before going on with and, and the plural of the letters inside the name", () => {
    const source = 'units (each, a "Harbour QPU" and together with the shares, the "Harbour Awards") vest. Each Harbour QPU pays; the Harbour QPUs vest.';
    assert.deepEqual(found(source), ["QPU", "QPU", "QPUs"]);
  });
  it("not when the plural of the letters stands alone, or the bracket goes on with other words", () => {
    assert.deepEqual(found('units (each, a "Harbour QPU" and together, the "Awards") vest. The QPUs vest.'), []);
    assert.deepEqual(found('units (each, a "Harbour QPU" which vests) vest. Each Harbour QPU pays.'), []);
  });
  it("not when the letters also stand alone, or the name is only the letters or only quoted", () => {
    assert.deepEqual(found('Reed (the "QPV Harbour Company") pays. QPV signs.'), []);
    assert.deepEqual(found('Reed (the "QPV") pays.'), []);
    assert.deepEqual(found('He wrote "QPV Act" twice.'), []);
    assert.deepEqual(found(""), []);
  });
});

describe("undefined-acronym: explained by the place", () => {
  const reported = (source: string): readonly string[] =>
    namedRuleRun("undefined-acronym", source, en, "a.txt", "legal/contract").findings.map((finding) => String(finding));
  const OTHERS = "The QPV pays the WXK, and the ZJQ signs for the VBX.\n\n";
  const added = (text: string): number => reported(`${OTHERS}${text}\n`).length - reported(OTHERS).length;

  [
    "The Quay Order (SI 2031/412) holds.",
    "The bank reads Regulation QQ today.",
    "The wall was built in 312 BC and fell.",
    "NOTA BENE: the gate is shut.",
    "The log stays open (see the TL;DR of the note).",
    "We scored the harbour system (commonly referred to as HARLOG) twice.",
    "      Harbour Clerk (HC): The person who keeps the log.\n\nThe HC signs.",
    'Units (each, a "Harbour QPU" and together with the shares, the "Harbour Awards") vest. The Harbour QPUs vest.',
  ].forEach((text) => {
    it(`valid: ${text.trim().slice(0, 60)}`, () => {
      assert.equal(added(text), 0);
    });
  });

  ["The SI team holds it.", "The BC team holds it.", "The HC signs.", 'Units (each, a "Harbour QPU" and the rest) vest. The QPUs vest.'].forEach((text) => {
    it(`invalid: ${text}`, () => {
      assert.equal(added(text), 1);
    });
  });
});
