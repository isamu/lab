import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { colonWordListParts } from "../packages/chaff/src/detectors/sentence-parts.ts";

// max-sentence-length and a colon that opens a catalogue of single words (the spellings of a word, the forms of a name):
// the list is no clause to split, so the words before the colon and each listed word are measured apart. Self-written text.

before(async () => {
  await en.prepare?.({ pos: true });
});

const enFindings = (source: string): readonly string[] => namedRuleRun("max-sentence-length", `${source}\n`, en, "a.md", "business/email").findings;

const LEAD = "Sailors and traders spelled the word in many ways over the centuries";
const SPELLINGS = "tufon, tuffon, taifun, tiphon, tyfoon, typhon, typhoun, tayfun, taifeng, ty[f]oon, and typhoon";

describe("a colon that opens a catalogue of single words", () => {
  it("measures the words before the colon and each listed word apart", () => {
    assert.deepEqual(colonWordListParts(`${LEAD}: ${SPELLINGS}.`), [LEAD, ...SPELLINGS.replace("and ", "").split(", ")]);
    assert.deepEqual(enFindings(`${LEAD}: ${SPELLINGS}.`), []);
    assert.deepEqual(enFindings(`${LEAD}: ${SPELLINGS}`), []);
  });

  it("reads quoted words as listed words", () => {
    const quoted = `${LEAD}: “tufon”, “taifun”, “tiphon”, “tyfoon”, “typhon”, “tayfun”, “taifeng”, “typhoun” or “typhoon”.`;
    assert.equal(colonWordListParts(quoted)?.[0], LEAD);
    assert.deepEqual(enFindings(quoted), []);
  });

  it("still reports words before the colon that are too long by themselves", () => {
    const longLead = `${LEAD} and in the letters, logs, charts and books that they left behind them for us to read`;
    assert.deepEqual(enFindings(`${longLead}: ${SPELLINGS}.`), ["This sentence runs 29 words (limit 18)"]);
  });

  it("still counts a colon followed by clauses, a short list, or a list the sentence goes on after", () => {
    const clauses = "We had several reasons for the delay: the trucks were late, the roads were closed, the staff were ill, and the weather was bad.";
    assert.equal(colonWordListParts(clauses), undefined);
    assert.equal(enFindings(clauses).length, 1);
    const short = "After a long and careful look at every option the committee in the end kept just three colours: red, blue, and green.";
    assert.equal(colonWordListParts(short), undefined);
    assert.equal(enFindings(short).length, 1);
    const goesOn = `${LEAD}: ${SPELLINGS} were all in use at one time or another.`;
    assert.equal(colonWordListParts(goesOn), undefined);
    assert.equal(enFindings(goesOn).length, 1);
  });

  it("does not read a list without a colon", () => {
    assert.equal(colonWordListParts(`${LEAD} as ${SPELLINGS}.`), undefined);
  });
});
