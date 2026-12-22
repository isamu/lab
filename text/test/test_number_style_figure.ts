import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { groupsFromFiveDigits, isFigureByConvention } from "../packages/chaff/src/detectors/number-style-figure.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// number-style-consistency: numbers every style writes in figures, and the comma that starts at five digits. Self-written.

const flagged = (source: string): string[] =>
  runRules(buildDocument("t.md", source, en), loadRules("en"), {}, true, "blog/tech")
    .findings.filter((finding) => finding.rule === "number-style-consistency")
    .map((finding) => String(finding.values["written"]));

before(async () => {
  await en.prepare?.({ pos: true });
});

describe("isFigureByConvention", () => {
  const cases: readonly (readonly [string, string, boolean])[] = [
    ["It ran at ", " units/s in the test.", true],
    ["It ran at ", " units/sector in the test.", false],
    ["We kept ", " files/folders there.", false],
    ["The balance is -", " seats.", true],
    ["The balance is (−", " seats).", true],
    ["a well-", " seats", false],
    ["We ran ", " drafts × 3 readers.", true],
    ["We ran 4 drafts × ", " readers.", true],
    ["We ran ", " careful human readers × 2.", true],
    ["We asked ", " readers.", false],
    ["", "", false],
  ];
  cases.forEach(([before_, after, expected]) => {
    it(`${before_}N${after}`, () => assert.equal(isFigureByConvention(before_, after), expected));
  });
});

describe("groupsFromFiveDigits", () => {
  const cases: readonly (readonly [string, readonly string[], string, boolean])[] = [
    ["four digits plain, five grouped", ["8000", "2400"], "8000 to 20,000 ft", true],
    ["a number of four digits grouped elsewhere", ["8000"], "8000 ft and 7,200 ft", false],
    ["five digits plain", ["8000", "20000"], "8000 to 20000 ft and 30,000 ft", false],
    ["a decimal is no grouping", ["8000"], "8000 ft, 20,000 ft and 1.2,345", true],
    ["no plain number", [], "20,000 ft", true],
  ];
  cases.forEach(([name, plain, source, expected]) => {
    it(name, () => assert.equal(groupsFromFiveDigits(plain, source), expected));
  });
});

const GROUPED =
  "The road has 12,000 cars a day. The town has 45,000 people. The lake holds 90,000 fish. The fair drew 30,000 guests. The park has 11,000 trees.";
const WORDS =
  "We met three editors. We read four drafts. We kept five notes. We sent six letters. We lost two pages. We saw seven readers. We had eight calls.";

describe("number-style-consistency", () => {
  it("reads a comma that starts at five digits as one style", () => {
    assert.deepEqual(flagged(`${GROUPED} The school has 8000 pupils.\n`), []);
  });

  it("still reports a plain number beside a grouped one of the same length", () => {
    assert.deepEqual(flagged(`${GROUPED} The club has 7,200 members. The school has 8000 pupils.\n`), ["8000"]);
  });

  it("still reports a plain number of five digits", () => {
    assert.deepEqual(flagged(`${GROUPED} The school has 80000 pupils.\n`), ["80000"]);
  });

  [
    "We scored 4 drafts × 3 readers.",
    "It served 6 units/s.",
    "The balance was −4 seats.",
    "Few Category 4 storms came.",
    "Few Level 6 and 7 alerts came.",
    "Only category 2 and 3 hurricanes reached the coast.",
    "Only category 4 hurricanes reached the coast.",
    "The Hour 2 rooms were full.",
  ].forEach((sentence) => {
    it(`does not count: ${sentence}`, () => assert.deepEqual(flagged(`${WORDS} ${sentence}\n`), []));
  });

  it("still reports a plain count in figures", () => {
    assert.deepEqual(flagged(`${WORDS} We asked 4 readers.\n`), ["4"]);
  });

  it("still reports a count after a series that no name word opens", () => {
    assert.deepEqual(flagged(`${WORDS} We asked 3, 4 and 5 readers.\n`), ["5"]);
  });
});
