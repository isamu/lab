import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { workEntrySpans } from "../packages/chaff/src/detectors/name-variant-reference-list.ts";

// name-variant: a list of works ("Title (1977) by Author") names each work and its maker; a title or a maker a letter away
// from a name of the text is another name, not a slip. Self-written text.

const variants = (source: string): readonly string[] => namedRuleRun("name-variant", source, en, "a.md").findings;

const PROSE = "Harlow led the survey in May. Harlow wrote the report. The crew flew with Harlow again in June.\n";

const workList = (entries: readonly string[]): string => ["# Storms in print", "", PROSE, ...entries.flatMap((entry) => [entry, ""])].join("\n");

const WORKS = ["- Cold Front (1951) by Mary Lund", "- Marlow : Notes from the coast (1962) by Peter Shaw", "- Gale Warning (1977) by Anna P. Barlow."];

describe("name-variant: a list of works", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("a title or a maker in a list of works is not compared with the names of the text", () => {
    assert.deepEqual(variants(workList(WORKS)), []);
  });

  it("the same form outside a list of works is still reported", () => {
    const outside = `${PROSE}Barlow checked the gauges.\n`;
    assert.deepEqual(variants(outside), ['"Barlow" is one letter away from "Harlow", which the document uses more than once']);
  });

  it("one entry alone does not make a list of works", () => {
    assert.deepEqual(variants(workList(WORKS.slice(1, 2))), ['"Marlow" is one letter away from "Harlow", which the document uses more than once']);
    assert.deepEqual(variants(workList(WORKS.slice(2))), ['"Barlow" is one letter away from "Harlow", which the document uses more than once']);
  });

  it("workEntrySpans: list items naming a year and a maker, when there are enough of them", () => {
    const source = workList([...WORKS, "- Dry Season (1980) directed by Ruth Kemp"]);
    assert.equal(workEntrySpans(source).length, 4);
    assert.deepEqual(workEntrySpans(workList(WORKS.slice(1))), []);
    assert.deepEqual(workEntrySpans(workList(["- Rain in 1977 by noon", "- The 1951 storm (big) by far", "- Wind (1962), by Lund"])), []);
  });
});
