import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { namedYearEntrySpans } from "../packages/chaff/src/detectors/name-variant-reference-list.ts";

// name-variant: a list of names each with a year ("Marlow 1962", "Edna 1954, Hazel 1954") names each entry on its own; one a
// letter away from a name of the text is another name, not a slip. Self-written text.

const variants = (source: string): readonly string[] => namedRuleRun("name-variant", source, en, "a.md").findings;

const PROSE = "Harlow led the survey in May. Harlow wrote the report. The crew flew with Harlow again in June.\n";

const page = (entries: readonly string[]): string => ["# Retired storm names", "", PROSE, ...entries.flatMap((entry) => [entry, ""])].join("\n");

const NAMES = ["Agnes 1972, Alma 1966", "Marlow 1962", "Edna 1954, Hazel 1954", "Inez 1966"];

describe("name-variant: a list of names with years", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("a name in a list of named years is not compared with the names of the text", () => {
    assert.deepEqual(variants(page(NAMES)), []);
  });

  it("one such line alone does not make a list", () => {
    assert.deepEqual(variants(page(NAMES.slice(1, 2))), ['"Marlow" is one letter away from "Harlow", which the document uses more than once']);
  });

  it("namedYearEntrySpans: lines of names with years, when there are enough of them", () => {
    assert.equal(namedYearEntrySpans(page(NAMES)).length, 4);
    assert.deepEqual(namedYearEntrySpans(page(NAMES.slice(0, 2))), []);
    assert.deepEqual(namedYearEntrySpans(page(["Founded 1962 by Marlow", "In 1954 Edna struck", "Marlow 1962 was wet"])), []);
  });
});
