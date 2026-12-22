import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { addressDepartmentSpans } from "../packages/chaff/src/detectors/address-department.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// undefined-acronym: the department code of a postal address (HW QR 3 on the line above 81730 Lakeside, Freedonia) is part of
// the address, not an acronym. Self-written text only.

const codesIn = (source: string): string[] => addressDepartmentSpans(source).map((span) => source.slice(span.start, span.end));

describe("addressDepartmentSpans", () => {
  it("a line of capital groups and a short number right above a postcode, a place and a country", () => {
    assert.deepEqual(codesIn("   Harbour Works AG\n   HW QR 3\n   81730 Lakeside, Freedonia\n"), ["HW QR 3"]);
    assert.deepEqual(codesIn("HW QR 12\r\n1043 Lakeside, Freedonia"), ["HW QR 12"]);
  });

  it("not a line of one group, with small letters or a long number, or above a line that is no postcode line", () => {
    assert.deepEqual(codesIn("HW 3\n81730 Lakeside, Freedonia"), []);
    assert.deepEqual(codesIn("HW Qr 3\n81730 Lakeside, Freedonia"), []);
    assert.deepEqual(codesIn("HW QR 3456\n81730 Lakeside, Freedonia"), []);
    assert.deepEqual(codesIn("HW QR 3\nLakeside, Freedonia"), []);
    assert.deepEqual(codesIn("HW QR 3\n81730 Lakeside"), []);
    assert.deepEqual(codesIn("HW QR 3\n\n81730 Lakeside, Freedonia"), []);
    assert.deepEqual(codesIn(""), []);
  });
});

describe("undefined-acronym: a department code in an address", () => {
  it("the code is no acronym; other letters still count", () => {
    const source =
      "# Addresses\n\nThe Quay Port Village (QPV) keeps the HDK list.\n\n   Jane Roe\n   Harbour Works AG\n   Corporate Research\n   HW QR 3\n   81730 Lakeside, Freedonia\n";
    assert.deepEqual(reportedAcronyms(en, source, "technical/spec"), ["HDK"]);
  });
});
