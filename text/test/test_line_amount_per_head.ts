import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// line-amount-mismatch: a cost per head in one sentence and, later in the section, a head count and a total that is not
// the count times the cost. Self-written text.

const RULE = "line-amount-mismatch";

const findingsOf = (source: string, adapter = ja): readonly string[] => namedRuleRun(RULE, source, adapter).findings;

const doc = (...paragraphs: readonly string[]): string =>
  ["# 修学旅行のお知らせ", "", "## 旅行代金", "", ...paragraphs.flatMap((text) => [text, ""])].join("\n");

const JA_FEE = "旅行代金は、1人あたり62,000円です。交通費と宿泊費を含みます。";
const EN_FEE = "The trip costs £300 per student. This covers coach travel and meals.";

describe("line-amount-mismatch: a total that is not the head count times the cost per head", () => {
  it("reports the total of a later sentence with one head count", () => {
    assert.deepEqual(findingsOf(doc(JA_FEE, "参加生徒は124名で、学年全体の旅行代金の総額は7,868,000円です。")), [
      "金額「7,868,000円」が、数量×単価（124名 × 62,000円 = 7,688,000円）と合いません",
    ]);
    assert.deepEqual(findingsOf(doc(EN_FEE, "With 124 students taking part, the total cost of the trip is £38,200."), en), [
      "The amount £38,200 is not quantity × unit price (124 students × £300 = £37,200)",
    ]);
  });

  it("a total the count and the cost give is right", () => {
    assert.deepEqual(findingsOf(doc(JA_FEE, "参加生徒は124名で、学年全体の旅行代金の総額は7,688,000円です。")), []);
    assert.deepEqual(findingsOf(doc(EN_FEE, "With 124 students taking part, the total cost of the trip is £37,200."), en), []);
  });

  it("is not read without a total word, with two head counts or two amounts, before the cost, or in another section", () => {
    assert.deepEqual(findingsOf(doc(JA_FEE, "参加生徒は124名で、7,868,000円を集めます。")), []);
    assert.deepEqual(findingsOf(doc(JA_FEE, "参加生徒は124名、引率は8名で、総額は7,868,000円です。")), []);
    assert.deepEqual(findingsOf(doc(JA_FEE, "参加生徒は124名で、総額は7,868,000円、うち補助は200,000円です。")), []);
    assert.deepEqual(findingsOf(doc("参加生徒は124名で、総額は7,868,000円です。", JA_FEE)), []);
    assert.deepEqual(findingsOf(doc(JA_FEE, "## 学年の予算", "", "参加生徒は124名で、総額は7,868,000円です。")), []);
    assert.deepEqual(findingsOf(doc(EN_FEE, "With 124 students and 9 teachers, the total cost is £38,200."), en), []);
  });

  it("two different costs per head in one section leave the total unread", () => {
    const two = "旅行代金は、1人あたり62,000円です。引率の教員は1人あたり30,000円です。";
    assert.deepEqual(findingsOf(doc(two, "参加生徒は124名で、総額は7,868,000円です。")), []);
  });
});
