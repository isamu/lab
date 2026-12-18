import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { indexedTermTest } from "../packages/chaff/src/structure/definition-index.ts";

// use-before-definition: a use the reader can follow, because an index names the section that defines the term, or because
// the place itself gives the name. Self-written text in the form of an agreement.

const early = (source: string): readonly string[] => namedRuleRun("use-before-definition", source, en, "a.md", "technical/spec").findings;

const WORDS = { markers: ["defined in the Section set forth opposite"], places: ["Preamble"] };

describe("indexedTermTest", () => {
  const index =
    "Each of the following terms is defined in the\nSection set forth opposite such term: Closing   2.01(b) Club   Preamble Fee | Section 3.1 Open Day  ten";
  const cases: readonly (readonly [string, string, boolean])[] = [
    ["a term with its section", "Closing", true],
    ["a term with a named part", "Club", true],
    ["a term in a table", "Fee", true],
    ["a term with no section", "Open Day", false],
    ["a term the index leaves out", "Hall", false],
  ];
  cases.forEach(([name, term, expected]) => {
    it(name, () => assert.equal(indexedTermTest(index, WORDS)(term), expected));
  });

  it("no index, or the pair before it", () => {
    assert.equal(indexedTermTest("Closing   2.01(b)", WORDS)("Closing"), false);
    assert.equal(indexedTermTest(`Hall   2.02. ${index}`, WORDS)("Hall"), false);
    assert.equal(indexedTermTest("", WORDS)("Closing"), false);
  });
});

const agreement = (index: string): string =>
  [
    "The club shall pay the fee before the Closing.",
    "",
    index,
    "",
    'The sale of the hall (the "Closing") takes place in May. The keys change hands at the Closing.',
    "",
  ].join("\n");

describe("use-before-definition: a use the reader can follow", () => {
  it("an index names the section that defines the term", () => {
    assert.deepEqual(
      early(agreement("Each of the following terms is defined in the Section set forth opposite such term:   Closing   2.01(b)   Fee   3.1")),
      [],
    );
  });

  it("still reported when the index leaves the term out, or there is none", () => {
    assert.equal(early(agreement("Each of the following terms is defined in the Section set forth opposite such term:   Fee   3.1")).length, 1);
    assert.equal(early(agreement("The fee is due in April.")).length, 1);
  });

  const control = (first: string): string => `${first}\n\nTo opt out, use the Global Privacy Control ("GPC") of the browser. The GPC is sent with each page.\n`;

  it("the long name stands right before the bracket that holds the term", () => {
    assert.deepEqual(early(control("You may use the Global Privacy Control (GPC) here. We read the GPC signal.")), []);
    assert.equal(early(control("You may use the browser (GPC) here. We read the GPC signal.")).length, 1);
  });

  const example = (first: string): string => `${first}\n\nHere is a variant of the running example ("Example 4"). The text of Example 4 is short.\n`;

  it("the sentence introduces the term by name", () => {
    assert.deepEqual(early(example("We explain the plan with a running example, called **Example 4**.")), []);
    assert.equal(early(example("We explain the plan with the code of **Example 4**.")).length, 1);
  });
});
