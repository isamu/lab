import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { inlineTriads, triadWordsOf } from "../packages/chaff/src/detectors/inline-triad.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// inline-triad: three short phrases strung on commas with no and / or, counted per 1000 words. Every sentence here is self-written.

const RULE = "inline-triad";
const WORDS = triadWordsOf(buildDocument("w.md", "# W\n\nA line.\n", en).lexicons[RULE] ?? []);

const matched = (sentence: string): string[] => inlineTriads(sentence, WORDS).map((triad) => triad.matched);

/** Plain sentences with no run of three, so a document reaches the length the rule measures. */
const FILLER = Array.from({ length: 30 }, (_, at) => `Line ${String(at + 1)} says one plain thing about the weekly plan.`).join(" ");

const findingsOf = (body: string): readonly string[] => namedRuleRun(RULE, `# Notes\n\n${body}\n\n${FILLER}\n`, en, "a.md", "blog/essay").findings;

const TRIADS = [
  "I started with simple things: scrambled eggs, roasted vegetables, a basic tomato soup.",
  "Most dishes start the same way: an onion, some garlic, a little oil.",
  "In the evenings I was chopping, stirring, paying attention.",
  "People come for the table, the conversation, the feeling of being cared for.",
].join(" ");

describe("inlineTriads", () => {
  it("finds three parallel phrases strung on commas", () => {
    assert.deepEqual(matched("They come for the table, the conversation, the feeling of being cared for."), [
      "They come for the table, the conversation, the feeling of being cared for",
    ]);
    assert.deepEqual(matched("I was chopping, stirring, paying attention."), ["I was chopping, stirring, paying attention"]);
  });

  it("finds three short items opened by a colon, parallel or not", () => {
    assert.deepEqual(matched("I started with simple things: scrambled eggs, roasted vegetables, a basic tomato soup."), [
      "scrambled eggs, roasted vegetables, a basic tomato soup",
    ]);
  });

  it("gives the position of the run in the sentence", () => {
    const sentence = "We packed: maps, ropes, lamps.";
    const [triad] = inlineTriads(sentence, WORDS);
    assert.ok(triad !== undefined);
    assert.equal(sentence.slice(triad.start, triad.end), "maps, ropes, lamps.");
  });

  it("leaves a list joined with and / or", () => {
    assert.deepEqual(matched("It was fast, simple, and reliable."), []);
    assert.deepEqual(matched("Bring the map, the rope or the lamp."), []);
  });

  it("leaves a run of four or more", () => {
    assert.deepEqual(matched("We packed: maps, ropes, lamps, tents."), []);
    assert.deepEqual(matched("She bought the bread, the milk, the eggs, the tea."), []);
  });

  it("leaves commas that break a sentence rather than list items", () => {
    assert.deepEqual(matched("Well, honestly, it works."), []);
    assert.deepEqual(matched("However, in practice, the plan held."), []);
    assert.deepEqual(matched("The plan, which we wrote, held up."), []);
  });

  it("leaves names, titles, places and figures", () => {
    assert.deepEqual(matched("Signed by Jane Roe, Director, Digital Service."), []);
    assert.deepEqual(matched("The office is in Leeds, West Yorkshire, England."), []);
    assert.deepEqual(matched("It opened on Monday, 3 March, 2025."), []);
  });

  it("leaves one word said again", () => {
    assert.deepEqual(matched("This is an old, old, old fight."), []);
  });

  it("leaves two phrases in different forms without a colon", () => {
    assert.deepEqual(matched("After lunch, the team, quite tired, went home."), []);
  });

  it("reads nothing from an empty sentence or one with no comma", () => {
    assert.deepEqual(matched(""), []);
    assert.deepEqual(matched("No commas here."), []);
    assert.deepEqual(matched(", , ,"), []);
  });
});

describe("inline-triad", () => {
  it("reports every run once a long document holds enough of them", () => {
    const findings = findingsOf(TRIADS);
    assert.equal(findings.length, 4);
    assert.match(findings[0] ?? "", /scrambled eggs, roasted vegetables, a basic tomato soup" and other threes strung on commas: \d+ per 1000 words/u);
  });

  it("does not report fewer than three runs", () => {
    assert.deepEqual(findingsOf("In the evenings I was chopping, stirring, paying attention. People come for the table, the conversation, the company."), []);
  });

  it("does not report a run inside a list item or inside quotation marks", () => {
    const listed = ["- maps, ropes, lamps", "- the bread, the milk, the eggs", "- chopping, stirring, tasting"].join("\n");
    assert.deepEqual(findingsOf(`${listed}\n\nShe said "the bread, the milk, the eggs" twice.`), []);
  });

  it("does not report a short document", () => {
    const short = namedRuleRun(RULE, `# Notes\n\n${TRIADS}\n`, en, "a.md", "blog/essay").findings;
    assert.deepEqual(short, []);
  });
});
