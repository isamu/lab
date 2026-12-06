import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { listedCountMismatches, type ListedCountWords } from "../packages/chaff/src/structure/prose-listed-counts.ts";
import type { Amount } from "../packages/chaff/src/structure/total.ts";

// 合計の語のすぐ前に並べた、助数詞の無い数（total-mismatch の文の側）。木を作らずに、単位の付いた量を直に渡して確かめる。

const WORDS: ListedCountWords = {
  totals: ["a total of", "total of"],
  joiners: [", and ", ", ", " and "],
  partials: ["including", "mainly"],
  counterUnits: ["item"],
};

const unitOf = (whole: string, suffix: string | undefined): string => {
  if (whole.startsWith("$")) return "$";
  return suffix === " items" ? "item" : "hour";
};

/** source の中の、単位の付いた量（テスト用: "N items" と "$N" と "N hours"）。 */
const amountsIn = (source: string): Amount[] =>
  [...source.matchAll(/\$?(\d+)( items| hours)?/gu)]
    .filter((match) => match[0].startsWith("$") || match[2] !== undefined)
    .map((match) => {
      const offset = match.index + (match[0].startsWith("$") ? 1 : 0);
      const unit = unitOf(match[0], match[2]);
      return { offset, end: match.index + match[0].length, value: Number(match[1]), unit };
    });

const mismatches = (source: string, words: ListedCountWords = WORDS): string[] =>
  listedCountMismatches(source, [{ start: 0, end: source.length }], amountsIn(source), words).map(
    (issue) => `${String(issue.values["written"])}≠${String(issue.values["sum"])}`,
  );

describe("listedCountMismatches", () => {
  it("adds a list of counts of different nouns right before the total phrase", () => {
    assert.deepEqual(mismatches("30 new features, 12 revisions and 8 notes, for a total of 48 items."), ["48 items≠50 items"]);
    assert.deepEqual(mismatches("30 new features, 12 revisions, and 8 notes for a total of 48."), ["48≠50"]);
    assert.deepEqual(mismatches("30 features and 12 fixes, a total of 40"), ["40≠42"]);
  });

  it("is silent when the list adds up, or when the counts nearest the total add up", () => {
    assert.deepEqual(mismatches("30 new features, 12 revisions and 8 notes, for a total of 50 items."), []);
    assert.deepEqual(mismatches("30 new features, 12 revisions and 8 notes, for a total of 20."), []);
  });

  it("reads no list where the counts are joined by other words, or a quantity sits in it", () => {
    assert.deepEqual(mismatches("3 sessions of 2 people each, for a total of 7."), []);
    assert.deepEqual(mismatches("30 features, 2 hours and 8 notes, for a total of 41."), []);
    assert.deepEqual(mismatches("30 features, $12 and 8 notes, for a total of 41."), []);
    assert.deepEqual(mismatches("30 new big shiny features and 8 notes, for a total of 41."), []);
    assert.deepEqual(mismatches("2021, 2022 and 2023, for a total of 3."), []);
  });

  it("reads no total in a unit other than a counter, or followed by another word", () => {
    assert.deepEqual(mismatches("30 features and 12 fixes, for a total of 48 hours."), []);
    assert.deepEqual(mismatches("30 features and 12 fixes, for a total of $48."), []);
    assert.deepEqual(mismatches("30 features and 12 fixes, for a total of 48 new entries."), []);
    assert.deepEqual(mismatches("30 features and 12 fixes, for a total of about 48."), []);
  });

  it("reads no list introduced as only some of the items", () => {
    assert.deepEqual(mismatches("60 changes, including 30 features and 12 fixes, for a total of 60."), []);
    assert.deepEqual(mismatches("mainly 30 features and 12 fixes, for a total of 48."), []);
  });

  it("says nothing with no sentence, no text, one count, no joiners, or no total phrase", () => {
    assert.deepEqual(listedCountMismatches("30 a and 12 b, a total of 48", [], [], WORDS), []);
    assert.deepEqual(mismatches(""), []);
    assert.deepEqual(mismatches("30 features, for a total of 48."), []);
    assert.deepEqual(mismatches("30 features and 12 fixes, for a total of 48.", { ...WORDS, joiners: [] }), []);
    assert.deepEqual(mismatches("30 features and 12 fixes, 48 in all."), []);
    assert.deepEqual(mismatches("for a total of 48."), []);
  });
});
