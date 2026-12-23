import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { wordJoinedCapitalSpans } from "../packages/chaff/src/detectors/letter-joined-name.ts";

// undefined-acronym and capitals joined after a capitalised word in a name (Quaybase-QN, Harbour-WS): the word makes the
// name, so the capitals are the name's last part, not an acronym waiting for its expansion. A prefix (Non-, Pre-) does not
// make a name. Self-written.

const PREFIXES = ["non", "pre", "anti"];
const covered = (text: string): string[] => wordJoinedCapitalSpans(text, PREFIXES).map((span) => text.slice(span.start, span.end));

describe("wordJoinedCapitalSpans", () => {
  it("valid: a capitalised word joined by a hyphen to capitals that end the word", () => {
    assert.deepEqual(covered("### Deprecating Quaybase-QN"), ["Quaybase-QN"]);
    assert.deepEqual(covered("They use Harbour-WS, Quaybase-QN, and others."), ["Harbour-WS", "Quaybase-QN"]);
  });

  it("invalid: before a noun the two parts qualify it, and make no name of their own", () => {
    assert.deepEqual(covered("The count uses the Reedcount-QPV method."), []);
    assert.deepEqual(covered("the Lerwick-QPV\nagreement and Harbour-WS Tools"), []);
    assert.deepEqual(covered("Read Harbour-WS\n\nThe crew signs."), ["Harbour-WS"]);
    assert.deepEqual(covered("###Retiring Quaybase-QN\nThe crew signs."), ["Quaybase-QN"]);
  });

  it("invalid: a prefix, a short word, capitals going on with a hyphen or letters, lower-case word, capitals first", () => {
    assert.deepEqual(covered("Non-GAAP and Pre-IPO and ANTI-QPV"), []);
    assert.deepEqual(covered("Ex-QPV staff and Qa-QN"), []);
    assert.deepEqual(covered("Harbour-WS-2 and Harbour-WSx and Harbour-WS2"), []);
    assert.deepEqual(covered("the harbour-WS tool"), []);
    assert.deepEqual(covered("QPV-Harbour and RT-PCR"), []);
    assert.deepEqual(covered(""), []);
  });
});

describe("undefined-acronym: capitals after a capitalised word", () => {
  it("valid: the capitals of a product's name are not reported; other letters are", () => {
    assert.deepEqual(reportedAcronyms(en, "# Projects\n\nWe retire Quaybase-QN. The LRK desk agrees.\n"), ["LRK"]);
  });

  it("invalid: capitals joined to a word before a noun are reported", () => {
    assert.deepEqual(reportedAcronyms(en, "# Votes\n\nThe clerk counts with the Reedcount-QPV method.\n"), ["QPV"]);
  });

  it("invalid: capitals after a prefix, and the same capitals alone, are reported", () => {
    assert.deepEqual(reportedAcronyms(en, "# Costs\n\nThe Non-QPV costs rise.\n"), ["QPV"]);
    assert.deepEqual(reportedAcronyms(en, "# Projects\n\nWe retire Quaybase-QN. The QN team agrees.\n"), ["QN"]);
  });
});
