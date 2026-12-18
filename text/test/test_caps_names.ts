import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { disclaimerSpans, isNameList, isSymbol } from "../packages/chaff/src/detectors/caps-names.ts";

// all-caps-shouting: capitals that are names, notation or a disclaimer. Self-written.

const PLAIN =
  "You open the gate, send a note, receive the keys, close the door and create a table. The notes for the report say that the foreign table is here.\n\n";
const shouted = (source: string): readonly string[] => namedRuleRun("all-caps-shouting", `${PLAIN}${source}\n`, en, "a.txt", "technical/spec").findings;

describe("isNameList, isSymbol", () => {
  const lists: readonly (readonly [string, boolean])[] = [
    ["OPEN, SEND, CLOSE", true],
    ["OPEN, CREATE TABLE, CLOSE", true],
    ["CREATE TABLE", false],
    ["OPEN, SEND AND CLOSE", false],
    ["DO NOT OPEN", false],
    ["OPEN", false],
    ["", false],
  ];
  lists.forEach(([run, expected]) => {
    it(run, () => {
      const found = isNameList(run, (item) => item === "CREATE TABLE");
      assert.equal(found, expected);
    });
  });
  const symbols: readonly (readonly [string, boolean])[] = [
    ["N", true],
    ["III", true],
    ["IV", true],
    ["MIX", false],
    ["OPEN", false],
  ];
  symbols.forEach(([word, expected]) => {
    it(word, () => {
      assert.equal(isSymbol(word), expected);
    });
  });
});

describe("disclaimerSpans", () => {
  const source = "One.\n\nNO WARRANTY OF\nANY KIND IS GIVEN.\n\nTwo.";
  it("the paragraph that holds the phrase, across its line break", () => {
    assert.deepEqual(
      disclaimerSpans(source, ["WARRANTY OF ANY KIND"]).map((span) => source.slice(span.start, span.end)),
      ["NO WARRANTY OF\nANY KIND IS GIVEN."],
    );
  });
  it("none without the phrase, the phrases or the text", () => {
    assert.deepEqual(disclaimerSpans(source, ["MERCHANTABILITY"]), []);
    assert.deepEqual(disclaimerSpans(source, []), []);
    assert.deepEqual(disclaimerSpans("", ["MERCHANTABILITY"]), []);
  });
});

describe("all-caps-shouting: names, notation and disclaimers", () => {
  [
    "The calls are OPEN, SEND, RECEIVE, CLOSE, and the rest.",
    "For more, see CREATE FOREIGN TABLE.",
    "The text reads C IV, N III, A B C for the lines.",
    "NOTES FOR THE REPORT 2031 TABLE:",
    "The note is given as is and\nTHE SENDER MAKES NO WARRANTY OF ANY KIND FOR THE DOOR AND THE GATE.",
  ].forEach((source) => {
    it(`valid: ${source.split("\n", 1)[0] ?? ""}`, () => {
      assert.deepEqual(shouted(source), []);
    });
  });

  ["Please DO NOT OPEN THE GATE today.", "Please OPEN, SEND AND CLOSE THE NOTE today.", "So NOTES FOR THE REPORT 2031 matter."].forEach((source) => {
    it(`invalid: ${source}`, () => {
      assert.equal(shouted(source).length, 1);
    });
  });
});
