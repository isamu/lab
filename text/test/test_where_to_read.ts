import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { saysWhereToRead, whereToReadVocabulary } from "../packages/lang-en/src/where-to-read.ts";

// agentless-passive の英語で、どこに書いてあるかを読み手に言う受動（is outlined in / can be found on）。例文はすべて自作。

const RULE = "agentless-passive";

const reported = (text: string): boolean =>
  runRules(buildDocument("t.md", `# T\n\n${text}\n`, en), loadRules("en"), { [RULE]: "normal" }, false, "business/report").findings.some(
    (finding) => finding.rule === RULE,
  );

describe("agentless-passive (en): どこで読めるかを言う受動", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  [
    "The senior role is outlined in the job guide.",
    "The current status is detailed in the table below.",
    "The two criteria are listed below.",
    "The terms are defined at the end of this guide.",
    "The steps are now described in the handbook.",
    "More details can be found on our hiring page.",
    "Examples may be found below.",
  ].forEach((text) => {
    it(`指さない: ${text}`, () => assert.equal(reported(text), false));
  });

  [
    "The plan was outlined in the meeting.",
    "The steps have been described in the handbook.",
    "The steps are being documented in the handbook.",
    "The trips must be listed in the report.",
    "The risks are listed.",
    "Two errors were found in the report.",
    "The missing file was found.",
    "The budget is approved in March.",
  ].forEach((text) => {
    it(`指す: ${text}`, () => assert.equal(reported(text), true));
  });
});

describe("saysWhereToRead", () => {
  const entry = (pattern: string, group?: string): { pattern: string; weight: undefined; instead_of: undefined; group?: string } => ({
    pattern,
    weight: undefined,
    instead_of: undefined,
    ...(group === undefined ? {} : { group }),
  });
  const vocabulary = whereToReadVocabulary({ "where-to-read-participle": [entry("listed"), entry("found", "findable")], "text-place": [entry("below")] });
  const words = (text: string): { value: string; pos: string }[] => text.split(" ").map((value) => ({ value, pos: "" }));

  it("大文字でも語彙表と照らす", () => assert.equal(saysWhereToRead(words("Terms ARE Listed Below"), 1, 2, vocabulary), true));

  it("found は can be / may be の後だけ", () => {
    assert.equal(saysWhereToRead(words("It can be found below"), 2, 3, vocabulary), true);
    assert.equal(saysWhereToRead(words("It is found below"), 1, 2, vocabulary), false);
    assert.equal(saysWhereToRead(words("It must be found below"), 2, 3, vocabulary), false);
  });

  it("語彙表が空、文の端、空の列では false", () => {
    assert.equal(saysWhereToRead(words("Terms are listed below"), 1, 2, whereToReadVocabulary({})), false);
    assert.equal(saysWhereToRead(words("Terms are listed"), 1, 2, vocabulary), false);
    assert.equal(saysWhereToRead([], 0, 0, vocabulary), false);
  });
});
