import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { numberHyphens, verbHyphens } from "../packages/chaff/src/detectors/orthographic-variant-hyphen.ts";

// orthographic-variant: hyphens a spelling rule settles. All examples are self-written.

const RULE = "orthographic-variant";
const FRAME = {
  leads: ["do", "does", "can", "will", "may"],
  modals: ["can", "will", "should"],
  pronouns: ["i", "you", "we", "they"],
  particles: ["in", "up", "out", "off"],
};
const NUMBERS = { digits: ["one", "two", "twenty", "fifty"], places: ["hundred", "thousand"] };

const verbs = (text: string): string[] => verbHyphens(text, FRAME).map((slip) => `${slip.written}>${slip.other}@${slip.index}`);
const numbers = (text: string): string[] => numberHyphens(text, NUMBERS).map((slip) => `${slip.written}>${slip.other}@${slip.index}`);
const findingsOf = (source: string): readonly string[] => namedRuleRun(RULE, source, en).findings;

describe("orthographic-variant: a hyphen a spelling rule settles", () => {
  it("reads a phrasal compound where a lead and a pronoun, or a pronoun and a modal, ask for a verb", () => {
    assert.deepEqual(verbs("How do I check-in late?"), ["check-in>check in@9"]);
    assert.deepEqual(verbs("Then you can sign-up online. Will they log-out?"), ["sign-up>sign up@13", "log-out>log out@39"]);
    assert.deepEqual(verbs("We should e-mail the files."), []);
  });

  it("does not read the noun, a compound with more after it, or a frame without a pronoun", () => {
    assert.deepEqual(verbs("The check-in desk opens at noon. Can check-in start early?"), []);
    assert.deepEqual(verbs("We send you check-in details. Do you check-in-time it?"), []);
    assert.deepEqual(verbs("You can write a follow-up note."), []);
  });

  it("reads a number word hyphened to hundred or thousand with more of the number after it", () => {
    assert.deepEqual(numbers("within one-hundred twenty days"), ["one-hundred>one hundred@7"]);
    assert.deepEqual(numbers("Two-Thousand fifty units"), ["Two-Thousand>Two Thousand@0"]);
  });

  it("does not read a compound adjective, a number ending at the place word, or tens and units", () => {
    assert.deepEqual(numbers("a one-hundred-year flood, one-hundred days, twenty-one"), []);
    assert.deepEqual(numbers("one hundred twenty days"), []);
  });

  it("reports each one with the spelling the rule asks for", () => {
    assert.deepEqual(findingsOf("How do I check-in if I arrive late?\n"), [
      '"check-in" is used as a verb here; the hyphen belongs to the noun, and the verb is two words ("check in")',
    ]);
    assert.deepEqual(findingsOf("Pay within one-hundred twenty days of notice.\n"), [
      '"one-hundred" here; in a number written out, the hyphen joins only tens and units ("one hundred")',
    ]);
  });

  it("empty text and empty word lists", () => {
    assert.deepEqual(verbHyphens("", FRAME), []);
    assert.deepEqual(verbHyphens("do I check-in", { ...FRAME, particles: [] }), []);
    assert.deepEqual(numberHyphens("one-hundred twenty", { digits: [], places: [] }), []);
  });
});
