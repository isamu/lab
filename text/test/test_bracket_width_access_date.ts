import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// bracket-width-consistency: the access date after a cited source ((参照 2024-03-12)) follows the citation style's notation,
// not the prose's brackets. Every example is self-written.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const RULE = "bracket-width-consistency";
const findingsOf = (source: string): readonly string[] => namedRuleRun(RULE, source, ja, "a.md", "academic/paper").findings;

const PROSE = ["会議（定例）は月曜です。", "報告（月次）は金曜です。", "資料（最新版）を配ります。", "名簿（全員分）を配ります。", "日程（案）を示します。"];

const references = (aside: (date: string) => string): string[] => [
  "(1)“図書館の年報”. 図書館協会.",
  `https://example.org/annual/2023.html, ${aside("2024-03-12")}.`,
  "(2)“蔵書の統計”. 図書館協会.",
  `https://example.org/stats/, ${aside("2024-03-15")}.`,
  "(3)“利用の手引き”. 市立図書館.",
  `https://example.org/guide.pdf, ${aside("2024-04-01")}.`,
];

describe("bracket-width-consistency on access dates", () => {
  it("compares an access date's brackets ((参照 2024-03-12)) only with the other access dates", () => {
    assert.deepEqual(findingsOf([...PROSE, "", ...references((date) => `(参照 ${date})`), ""].join("\n")), []);
  });

  it("takes the label at either end of the aside ((2024/3/12閲覧))", () => {
    const after = (date: string): string => `(${date.replaceAll("-", "/")}閲覧)`;
    assert.deepEqual(findingsOf([...PROSE, "", ...references(after), ""].join("\n")), []);
  });

  it("still reports access dates written two ways", () => {
    const mixed = references((date) => `(参照 ${date})`).map((line) => line.replace("(参照 2024-04-01)", "（参照 2024-04-01）"));
    assert.equal(findingsOf([...PROSE, "", ...mixed, ""].join("\n")).length, 1);
  });

  it("still counts a cross-reference that names no date ((「第5」参照)) with the prose", () => {
    const crossReference = [...PROSE, "手順は別に定める。(「第5　公開」参照）", "様式は別に定める。(「第6　様式」参照）", ""].join("\n");
    assert.notDeepEqual(findingsOf(crossReference), []);
  });

  it("still counts a cross-reference to a section's number ((1-1リンク参照), （14.2を参照）) with the prose", () => {
    const sections = [...PROSE, "手順は別に定める(1-1リンク参照)。", "様式は別に定める(14.2を参照)。", ""].join("\n");
    assert.notDeepEqual(findingsOf(sections), []);
  });
});
