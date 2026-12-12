import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { comparisonPhrases, inConditionalClause, opensComparison } from "../packages/lang-en/src/passive-outside.ts";

// agentless-passive の英語で、受動の形が文の報告する動作の外にあるもの。例文はすべて自作。

const RULE = "agentless-passive";

const reported = (text: string): boolean =>
  runRules(buildDocument("t.md", `# T\n\n${text}\n`, en), loadRules("en"), { [RULE]: "normal" }, false, "business/report").findings.some(
    (finding) => finding.rule === RULE,
  );

describe("agentless-passive (en): 仮定の節と比べの句", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("if / unless の節の受動は、起きたことではなくその前提", () => {
    [
      "If the parcel has already been delivered, please ignore this note.",
      "If the invoice is lost, we will resend it.",
      "Unless the form is signed, nothing happens.",
      "We will resend it if the invoice is lost.",
    ].forEach((text) => assert.equal(reported(text), false, text));
  });

  it("仮定の節の外の受動は残す", () => {
    ["If you have questions, the report was sent yesterday.", "The report was sent yesterday.", "If so, the plan was approved last week."].forEach((text) =>
      assert.equal(reported(text), true, text),
    );
  });

  it("述語の形容詞の後ろの compared with / to は比べの句", () => {
    [
      "Excluding returns, sales were roughly flat compared with March.",
      "Traffic was steady compared with last month.",
      "Costs were slightly lower compared to the spring.",
    ].forEach((text) => assert.equal(reported(text), false, text));
  });

  it("be の述語としての compared with は受動のまま", () => {
    ["The two samples were compared with each other.", "The two samples were then compared with each other.", "Results were compared to the baseline."].forEach(
      (text) => assert.equal(reported(text), true, text),
    );
  });
});

/** "was/VBD flat/RB compared/VBN" の形で書いた列を、解析器の出力と同じ形にする。 */
const taggedOf = (source: string): { value: string; pos: string }[] =>
  source.split(" ").map((pair) => {
    const [value = "", pos = ""] = pair.split("/");
    return { value, pos };
  });

const PHRASES = comparisonPhrases({ "comparison-participle": [{ pattern: "compared with", weight: undefined, instead_of: undefined }] });

const READINGS: Readonly<Record<string, readonly string[]>> = { flat: ["JJ", "NN", "RB"], then: ["RB", "IN", "JJ"] };

const vocabulary = (word: string): readonly string[] | undefined => READINGS[word];

describe("opensComparison / inConditionalClause", () => {
  it("形容詞が一番の読みの副詞の後ろの compared with だけが比べの句", () => {
    const tagged = taggedOf("volume/NN was/VBD flat/RB compared/VBN with/IN Q2/NNP");
    assert.equal(opensComparison(tagged, 3, PHRASES, vocabulary), true);
    assert.equal(opensComparison(taggedOf("they/PRP were/VBD then/RB compared/VBN with/IN it/PRP"), 3, PHRASES, vocabulary), false);
    assert.equal(opensComparison(taggedOf("they/PRP were/VBD compared/VBN with/IN it/PRP"), 2, PHRASES, vocabulary), false);
    assert.equal(opensComparison(taggedOf("volume/NN was/VBD flat/RB compared/VBN"), 3, PHRASES, vocabulary), false);
  });

  it("語の外や空の列、語彙に無い語でも落ちない", () => {
    assert.equal(opensComparison([], 0, PHRASES, vocabulary), false);
    assert.equal(opensComparison(taggedOf("compared/VBN with/IN it/PRP"), 0, PHRASES, vocabulary), false);
    assert.equal(opensComparison(taggedOf("was/VBD flat/RB compared/VBN with/IN"), 2, [], vocabulary), false);
    assert.equal(opensComparison(taggedOf("was/VBD zorp/RB compared/VBN with/IN"), 2, PHRASES, vocabulary), false);
    assert.deepEqual(comparisonPhrases({}), []);
  });

  it("if / unless は、be の前で節の切れ目を越えないときだけ仮定の節", () => {
    assert.equal(inConditionalClause(taggedOf("If/IN payment/NN has/VBZ been/VBN sent/VBN"), 3), true);
    assert.equal(inConditionalClause(taggedOf("Unless/IN it/PRP is/VBZ signed/VBN"), 2), true);
    assert.equal(inConditionalClause(taggedOf("If/IN so/RB ,/, it/PRP was/VBD sent/VBN"), 4), false);
    assert.equal(inConditionalClause(taggedOf("It/PRP was/VBD sent/VBN"), 1), false);
  });

  it("空の列や先頭の be でも落ちない", () => {
    assert.equal(inConditionalClause([], 0), false);
    assert.equal(inConditionalClause(taggedOf("was/VBD sent/VBN"), 0), false);
    assert.equal(inConditionalClause(taggedOf("if/IN was/VBD"), -1), false);
  });
});
