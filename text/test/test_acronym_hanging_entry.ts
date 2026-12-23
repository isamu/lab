import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { layoutAcronyms } from "../packages/chaff/src/detectors/acronym-layout.ts";

// undefined-acronym: an entry of a list set with a hanging indent, as a plain-text specification writes one. The letters open
// the entry's line, and the lines that explain them are indented deeper. Self-written.

const known = (source: string): string[] => [...layoutAcronyms(source)];

describe("layoutAcronyms: an entry with a hanging indent", () => {
  it("valid: letters and a colon, with the explanation below and indented deeper", () => {
    assert.deepEqual(known("   QRW:  1 bit\n\n       Queue Reset Wanted.\n"), ["QRW"]);
  });

  it("valid: letters, a dash and the explanation, which goes on on deeper lines", () => {
    assert.deepEqual(known("   QX-WAIT -  waits for the harbour clerk\n      to sign the log.\n"), ["QX-WAIT"]);
    assert.deepEqual(known("\tQX-WAIT-2 - waits for the clerk\n\t   to sign.\n"), ["QX-WAIT-2"]);
  });

  it("invalid: the next line at the same indent or shallower, the last line, and a line in the middle of prose", () => {
    assert.deepEqual(known("   QRW:  1 bit\n   QRX:  1 bit\n"), []);
    assert.deepEqual(known("      QRW: 1 bit\n   Next paragraph.\n"), []);
    assert.deepEqual(known("   QRW: 1 bit"), []);
    assert.deepEqual(known("   The QRW: is it set?\n      Maybe.\n"), []);
  });

  it("invalid: a word in lower case, a single letter, no separator, empty text", () => {
    assert.deepEqual(known("   Window:  16 bits\n\n      The size.\n"), []);
    assert.deepEqual(known("   Q:  1 bit\n\n      The flag.\n"), []);
    assert.deepEqual(known("   QRW 1 bit\n\n      The flag.\n"), []);
    assert.deepEqual(known(""), []);
  });
});

describe("undefined-acronym: an entry with a hanging indent", () => {
  it("valid: letters a list introduces and its entries explain are not reported", () => {
    const source = [
      "# Flags",
      "",
      "The flags are QRW and QSY.",
      "",
      "   QRW:  1 bit",
      "",
      "      Queue reset wanted.",
      "",
      "   QSY:  1 bit",
      "",
      "      Queue synchronised.",
      "",
    ];
    assert.deepEqual(reportedAcronyms(en, source.join("\n")), []);
  });

  it("invalid: letters a list names but never explains under a hanging indent are reported", () => {
    const source = ["# Flags", "", "The flags are QRW and QSY.", "", "   QRW:  1 bit", "   QSY:  1 bit", ""];
    assert.deepEqual(reportedAcronyms(en, source.join("\n")), ["QRW", "QSY"]);
  });
});
