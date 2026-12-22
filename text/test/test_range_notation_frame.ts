import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { framedMarkRanges } from "../packages/chaff/src/detectors/range-word-frame.ts";

// range-notation-consistency: "from" or "between" opening a range that a mark closes. All examples are self-written.

const RULE = "range-notation-consistency";
const FRAMES = [
  { lead: "from", joint: "to", terms: ["name"] },
  { lead: "between", joint: "and", terms: ["name", "number"] },
] as const;
const NAMES = ["January", "April", "May", "October", "Sept", "Monday", "Friday"];
const MARKS = ["–", "-", "~"];

const framed = (text: string): string[] => framedMarkRanges(text, FRAMES, MARKS, NAMES).map((range) => `${range.written}>${range.joint}`);
const findingsOf = (source: string): readonly string[] => namedRuleRun(RULE, source, en).findings;

describe("range-notation-consistency: a word that opens a range closed by a mark", () => {
  it("reads from with month or weekday names, and between with names, numbers and amounts", () => {
    assert.deepEqual(framed("The lodge is busy from Sept-May. Desks open from Monday–Friday."), ["from Sept-May>to", "from Monday–Friday>to"]);
    assert.deepEqual(framed("A pass costs between $5-$30, and a tour between 10–20 dollars."), ["between $5-$30>and", "between 10–20>and"]);
    assert.deepEqual(framed("Trails close between October-April each year."), ["between October-April>and"]);
  });

  it("does not read from before numbers, ranges whose joint word follows, and dates or times", () => {
    assert.deepEqual(framed("Figures from 2019-2021 are shown. We moved from 10-20 rooms."), []);
    assert.deepEqual(framed("Costs rose between 2019-20 and 2021-22. Open from May-June to October."), []);
    assert.deepEqual(framed("Book between 9:00-5:00 or between 2026-10-02 and later."), []);
    assert.deepEqual(framed("Visit from May to October, or between 5 and 30 days."), []);
  });

  it("does not read a lowercase may, or a name inside a longer word", () => {
    assert.deepEqual(framed("You may go from may-be to Mayfair-April."), []);
  });

  it("reports each one with the words that make the range", () => {
    assert.deepEqual(findingsOf("The lodge is full from Sept-May. Tickets cost between $5-$30.\n"), [
      '"from Sept-May" opens the range with "from" and closes it with a mark; write "to" in place of the mark',
      '"between $5-$30" opens the range with "between" and closes it with a mark; write "and" in place of the mark',
    ]);
  });

  it("empty text and no frames", () => {
    assert.deepEqual(framedMarkRanges("", FRAMES, MARKS, NAMES), []);
    assert.deepEqual(framedMarkRanges("from Sept-May", [], MARKS, NAMES), []);
  });
});
