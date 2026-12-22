import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { linkLabelFindingsOf } from "../packages/chaff/src/detectors/name-variant-link-labels.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";

// name-variant: two labels of links to one place that differ only in their spaces are one name written two ways.
// Self-written text.

const labelFindings = (source: string): ReturnType<typeof linkLabelFindingsOf> =>
  linkLabelFindingsOf(source, buildDocument("a.md", source, en).markup?.links ?? []);

const variants = (source: string): readonly string[] => namedRuleRun("name-variant", source, en, "a.md").findings;

const SPEC = [
  "# Spec",
  "",
  "A [Route Table Object](#route-table-object) holds the routes. Each [Route Table Object](#route-table-object) is named.",
  "",
  "A path may point to a [`RouteTable Object`](#route-table-object) by reference.",
  "",
].join("\n");

describe("name-variant: link labels", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("a label to the same place written with other spaces, code marks aside", () => {
    assert.deepEqual(variants(SPEC), ['"RouteTable Object" is written "Route Table Object" elsewhere in the document (case, width or punctuation)']);
  });

  it("linkLabelFindingsOf: the place of the label, the usual label and none for other places or other words", () => {
    const source = SPEC;
    const [found] = labelFindings(source);
    assert.equal(found?.name, "RouteTable Object");
    assert.equal(found?.usual, "Route Table Object");
    assert.equal(source.slice(found?.offset, (found?.offset ?? 0) + "RouteTable Object".length), "RouteTable Object");
    const otherPlace = "[Route Table Object](#a) and [Route Table Object](#a), then [RouteTable Object](#b).\n";
    assert.deepEqual(labelFindings(otherPlace), []);
    const otherWords = "[Route Table Object](#a) and [Route Table Object](#a), then [the route table](#a).\n";
    assert.deepEqual(labelFindings(otherWords), []);
    const once = "[Route Table Object](#a), then [RouteTable Object](#a).\n";
    assert.deepEqual(labelFindings(once), []);
    const inCode = "[Route Table Object](#a) and [Route Table Object](#a).\n\n```\n[RouteTable Object](#a)\n```\n";
    assert.deepEqual(labelFindings(inCode), []);
  });
});
