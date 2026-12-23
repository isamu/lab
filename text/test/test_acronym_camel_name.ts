import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { writtenAsCamelNameIn } from "../packages/chaff/src/detectors/acronym-mention.ts";

// undefined-acronym and a name the text spells in its own mixed case (QiFi) but writes once in capitals (QIFI): the name's
// usual spelling is the mixed one, made of capitalised pieces, and it outnumbers the capitals. Self-written.

describe("writtenAsCamelNameIn", () => {
  it("valid: capitalised pieces inside sentences, more often than the capitals", () => {
    assert.ok(writtenAsCamelNameIn("Apache QiFi ships. The work on QiFi goes on. Our QIFI mark.", "QIFI"));
    assert.ok(writtenAsCamelNameIn("We use MiQiFi daily, and MiQiFi and QIFI agree. See MIQIFI.", "MIQIFI"));
  });

  it("invalid: as often as the capitals, two capitals side by side, one piece, short", () => {
    assert.ok(!writtenAsCamelNameIn("Read the SDCODE notes and the SdCode list.", "SDCODE"));
    assert.ok(!writtenAsCamelNameIn("QiFi ships. Our QIFI mark. The QIFI team.", "QIFI"));
    assert.ok(!writtenAsCamelNameIn("We use TCoP, and TCoP again. See TCOP.", "TCOP"));
    assert.ok(!writtenAsCamelNameIn("We use Qifi, and Qifi again. See QIFI.", "QIFI"));
    assert.ok(!writtenAsCamelNameIn("We use QiF and QiF. See QIF.", "QIF"));
    assert.ok(!writtenAsCamelNameIn("", "QIFI"));
  });
});

describe("undefined-acronym: a name in its own mixed case", () => {
  it("valid: the capitals of a name the text spells in mixed case more often are not reported", () => {
    const source = "# Projects\n\nApache QiFi ships. The work on QiFi goes on. Our QIFI mark is safe. The LRK desk agrees.\n";
    assert.deepEqual(reportedAcronyms(en, source), ["LRK"]);
  });

  it("invalid: capitals whose mixed spelling is written only once are reported", () => {
    assert.deepEqual(reportedAcronyms(en, "# Projects\n\nRead the QIFI notes and the QiFi list.\n"), ["QIFI"]);
  });
});
