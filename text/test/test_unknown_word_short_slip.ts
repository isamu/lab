import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// A four-letter word with two letters swapped (slio for silo), and the informal numbers and Latin words that are no slip.
// Every sentence is self-written.

const unknown = (source: string): readonly string[] => namedRuleRun("unknown-word", `${source}\n`, en).findings;

const said = (word: string, suggestion: string): string => `"${word}" is not in the dictionary; did you mean "${suggestion}"?`;

describe("unknown-word: a four-letter word with two letters swapped", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: the document writes the word itself, or another form of it, elsewhere", () => {
    assert.deepEqual(unknown("We keep the notes in a silo. That hall is not a slio."), [said("slio", "silo")]);
    assert.deepEqual(unknown("Teams build silos around their notes. That hall is not a slio."), [said("slio", "silo")]);
    assert.deepEqual(unknown("Send this with the form that we signed, and file it wiht care."), [said("wiht", "with")]);
  });

  it("valid: the document never writes the word", () => {
    assert.deepEqual(unknown("We keep the notes in a barn. That hall is not a slio."), []);
  });

  it("valid: a letter changed, added or left out, or the first two swapped, makes too many short words", () => {
    assert.deepEqual(unknown("We keep the notes in a silo. That hall is not a sklo."), []);
    assert.deepEqual(unknown("We keep the notes in a silo. That hall is not an islo."), []);
  });

  it("valid: the form used twice, quoted or written in code is the document's own word", () => {
    assert.deepEqual(unknown("We keep the notes in a silo. One slio holds the next slio."), []);
    assert.deepEqual(unknown('We keep the notes in a silo. The tool is named "slio".'), []);
    assert.deepEqual(unknown("We keep the notes in a silo. Run `slio` and read what slio prints."), []);
  });

  it("valid: Latin words of English text beside the words they look like", () => {
    assert.deepEqual(unknown("A pair of notes ranks pari passu, as it has been, nota bene, for years."), []);
    assert.deepEqual(unknown("The boon of pro bono work is that a dime saved on the per diem is a dime earned."), []);
  });
});

describe("unknown-word: words of everyday English the dictionary leaves out", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: circa, and the playful numbers", () => {
    assert.deepEqual(unknown("The boat was built circa 1955."), []);
    assert.deepEqual(unknown("I have said so a gajillion times."), []);
    assert.deepEqual(unknown("It cost a bajillion dollars, or a squillion, or a kajillion."), []);
  });

  it("invalid: a typo of one is still reported", () => {
    assert.deepEqual(unknown("The boat was built cirxa 1955."), [said("cirxa", "circa")]);
  });
});
