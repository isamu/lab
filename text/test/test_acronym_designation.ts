import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { designationSpans } from "../packages/chaff/src/detectors/designation.ts";

// undefined-acronym and the letters of a designation cited by number: they are part of an identifier, not an acronym the
// writer could spell out. Examples are self-written.

const spanned = (text: string): string[] => designationSpans(text).map((span) => text.slice(span.start, span.end));

describe("designationSpans", () => {
  it("valid: joint designations, a series after slashed numbers, a part after a dotted number, a number in groups", () => {
    assert.deepEqual(spanned("Follow ISO/IEC 27001 and ISO/IEC42001."), ["ISO/IEC", "ISO/IEC"]);
    assert.deepEqual(spanned("SQuaRE（ISO/IEC 250xx）"), ["ISO/IEC"]);
    assert.deepEqual(spanned("repealing Decision 2008/977/JHA."), ["JHA"]);
    assert.deepEqual(spanned("under ABC 1234.5 XYZ, the order"), ["XYZ"]);
    assert.deepEqual(spanned("procedures (SOP 50 10 7)"), ["SOP"]);
  });

  it("invalid: a pair without a number, a short number, one slashed number, a plain number, a number in thousands, capitals inside a word, empty text", () => {
    assert.deepEqual(spanned("Use TCP/IP here."), []);
    assert.deepEqual(spanned("Read ISO/IEC 27 now."), []);
    assert.deepEqual(spanned("Pay 24/SRE now."), []);
    assert.deepEqual(spanned("The ABC 12 XYZ meets. SOP 6 applies. The EP 63 members."), []);
    assert.deepEqual(spanned("Pay USD 1,000,000. MAU 12,500 users. EP 12,345 to Roe."), []);
    assert.deepEqual(spanned("xISO/IEC 27001 and 2008/977/JHAx"), []);
    assert.deepEqual(spanned(""), []);
  });
});

describe("undefined-acronym: the letters of a designation", () => {
  it("valid: not counted inside the designation", () => {
    assert.deepEqual(reportedAcronyms(en, "# Rules\n\nWe follow ISO/IEC 27001. This repeals Decision 2008/977/JHA. The SRE joins.\n"), ["SRE"]);
    assert.deepEqual(reportedAcronyms(en, "# Rules\n\nProbes are labelled under standard procedures (SOP 50 10 7). The SRE joins.\n"), ["SRE"]);
    assert.deepEqual(reportedAcronyms(ja, "# 規格\n\n規格であるISO/IEC 27001に合わせる。SREも見ます。\n"), ["SRE"]);
  });

  it("invalid: the same letters on their own are still acronyms", () => {
    assert.deepEqual(reportedAcronyms(en, "# Rules\n\nThe IEC sets rules. JHA rules apply. The EP has 63 members. The SRE joins.\n"), [
      "IEC",
      "JHA",
      "EP",
      "SRE",
    ]);
    assert.deepEqual(reportedAcronyms(ja, "# 規格\n\nIECの規格に合わせる。SREも見ます。\n"), ["IEC", "SRE"]);
  });
});
