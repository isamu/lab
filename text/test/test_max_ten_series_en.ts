import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// max-ten on English: the series the part of speech tells apart from clauses. Self-written text.

before(async () => {
  await en.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("max-ten", source, en, "a.md", "business/report", "strict").findings;

describe("max-ten: series told apart by the part of speech", () => {
  it("does not count a row of single verbs whose last item carries its object", () => {
    const verbs =
      "For a year after the contract ends, the agent shall not, at any time, in any place, by any means, solicit, induce, recruit or encourage any member of the staff to leave the firm.\n";
    assert.deepEqual(findingsOf(verbs), []);
    const fromClause =
      "When the audit ends, at the end of the year, the board will, as agreed, with care, check, sort, store and transfer the records of the members to the new office.\n";
    assert.deepEqual(findingsOf(fromClause), []);
  });

  it("counts the commas of the row when its single words are of different kinds", () => {
    const mixed =
      "For a year after the contract ends, the agent shall not, at any time, in any place, by any means, quickly, induce, recruit or encourage any member of the staff to leave the firm.\n";
    assert.deepEqual(findingsOf(mixed), ["6 commas in one sentence (limit 4)"]);
  });

  it("counts the comma after a clause that ends in a modal: it is not the first verb of the row", () => {
    const modal = "If the audit fails, at night, in the rain, as it may, wait, stop or pause the work at the site until the engineer arrives.\n";
    assert.deepEqual(findingsOf(modal), ["5 commas in one sentence (limit 4)"]);
  });

  it("does not count a row of coordinate adjectives before one noun", () => {
    const adjectives =
      "When the fee is paid, at once, the owner grants the user a perpetual, irrevocable, worldwide, royalty-free, non-exclusive licence to copy the maps.\n";
    assert.deepEqual(findingsOf(adjectives), []);
  });

  it("does not count a closed series whose middle items are long phrases naming things", () => {
    const things =
      "In the annual tables, as agreed, the survey counts wages, selected cash receipts from the sale of goods and crops, reported tips, earnings from work on farms and in small shops, holiday pay, unpaid bonuses owed by former employers to the staff, and meals given as pay.\n";
    assert.deepEqual(findingsOf(things), []);
  });

  it("counts the commas around a long middle item holding a verb of its own: it is a clause", () => {
    const clauses =
      "In the annual tables, as agreed, the survey counts wages, selected cash receipts from the sale of goods and crops, reported tips, earnings that workers get on farms and in small shops, holiday pay, unpaid bonuses that former employers owe to the staff, and meals given as pay.\n";
    assert.deepEqual(findingsOf(clauses), ["5 commas in one sentence (limit 4)"]);
  });
});
