import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { spellsAcronymByCapitals } from "../packages/chaff/src/detectors/orthographic-variant-acronym-letters.ts";

// orthographic-variant (en): an acronym's letters picked out in capitals across its expansion (AltoCumulus CAStellanus for ACCAS)
// are not a spelling of the word. The sentences are self-written.

before(async () => {
  await en.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, en).findings;

const at = (text: string, word: string, acronyms: readonly string[]): boolean =>
  spellsAcronymByCapitals(text, text.indexOf(word), text.indexOf(word) + word.length, new Set(acronyms));

describe("orthographic-variant: an acronym's letters across its expansion", () => {
  it("does not count AltoCumulus in the expansion of ACCAS beside Altocumulus", () => {
    const glossary =
      "# Clouds\n\nACCAS\n\nACCAS - AltoCumulus CAStellanus; mid-level clouds with turrets.\n\nAltocumulus is a mid-level cloud. Altocumulus forms in layers. Thin altocumulus may glow.\n";
    assert.deepEqual(findingsOf(glossary), []);
  });

  it("still reports a name in camel case whose capitals spell an acronym (Apache CloudStack, ACS)", () => {
    assert.equal(
      findingsOf("# Report\n\nThe ACS team met. Apache CloudStack shipped. Apache CloudStack grew. Apache CloudStack moved. Apache Cloudstack is next.\n")
        .length,
      1,
    );
  });

  it("still reports a mixed-case spelling that spells no acronym", () => {
    assert.equal(
      findingsOf("# Clouds\n\nAltocumulus is a mid-level cloud. Altocumulus forms in layers. Thin altocumulus may glow. AltoCumulus clouds pass.\n").length,
      1,
    );
  });

  it("spellsAcronymByCapitals: the capitals of two words or more spell an acronym of the document", () => {
    assert.equal(at("AltoCumulus CAStellanus; mid-level", "AltoCumulus", ["ACCAS"]), true);
    assert.equal(at("AltoCumulus CAStellanus; mid-level", "CAStellanus", ["ACCAS"]), true);
    assert.equal(at("AltoCumulus CAStellanus; mid-level", "AltoCumulus", ["ACC"]), false);
    assert.equal(at("Use HBase Tables today", "HBase", ["HB"]), false);
    assert.equal(at("Use HBase today", "HBase", ["HBT"]), false);
    assert.equal(at("Altocumulus Castellanus", "Altocumulus", ["AC"]), false);
    assert.equal(at("Universally Unique\n   IDentifiers (UUIDs)", "IDentifiers", ["UUID"]), true);
    assert.equal(at("The Apache CloudStack project", "CloudStack", ["ACS"]), false);
    assert.equal(at("", "x", []), false);
  });
});
