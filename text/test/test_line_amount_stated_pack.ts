import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// line-amount-mismatch: a price list whose count per pack is stated once outside the price table (1箱の入数：1,000枚,
// Count per box: 1,000 envelopes), and whose table prices one piece and one pack. Self-written text.

const RULE = "line-amount-mismatch";

const findingsOf = (source: string, adapter = ja): readonly string[] => namedRuleRun(RULE, source, adapter).findings;

const table = (heading: string, body: readonly string[]): string[] => {
  const width = heading.split("|").length - 2;
  return [heading, `|${" --- |".repeat(width)}`, ...body, ""];
};

const JA_PRODUCT = table("| 項目 | 内容 |", ["| 品番 | EN-1 |", "| 1箱の入数 | 1,000枚 |"]);
const EN_PRODUCT = table("| Item | Detail |", ["| Item code | EN-1 |", "| Count per box | 1,000 envelopes |"]);
const JA_TIER = "| ご注文数 | 1枚の単価（税抜） | 定価からの割引率 | 1箱の価格（税抜） | 1箱の価格（税込・10%） |";
const EN_TIER = "| Order quantity | Price per envelope (excl. tax) | Discount from list price | Box price (excl. tax) | Box price (incl. 8% tax) |";

const doc = (...blocks: readonly string[][]): string => ["# Price list", "", ...blocks.flat()].join("\n");

describe("line-amount-mismatch: a count per pack stated outside the price table", () => {
  it("compares the price of one piece times the stated count with the pack price", () => {
    const ja1 = table(JA_TIER, ["| 1〜9箱 | 8.0円 | 0% | 8,000円 | 8,800円 |", "| 100箱以上 | 6.4円 | 20% | 6,600円 | 7,260円 |"]);
    assert.deepEqual(findingsOf(doc(JA_PRODUCT, ja1)), ["金額「6,600円」が、数量×単価（1,000枚 × 6.4円 = 6,400円）と合いません"]);
    const en1 = table(EN_TIER, ["| 1–9 boxes | $0.080 | 0% | $80.00 | $86.40 |", "| 100 boxes or more | $0.064 | 20% | $66.00 | $71.28 |"]);
    assert.deepEqual(findingsOf(doc(EN_PRODUCT, en1), en), ["The amount $66.00 is not quantity × unit price (1,000 envelopes × $0.064 = $64.00)"]);
  });

  it("a row the stated count gives, and a pack price that is the count times the price less the row's discount, are right", () => {
    const right = table(JA_TIER, ["| 1〜9箱 | 8.0円 | 0% | 8,000円 | 8,800円 |", "| 100箱以上 | 6.4円 | 20% | 6,400円 | 7,040円 |"]);
    assert.deepEqual(findingsOf(doc(JA_PRODUCT, right)), []);
    const listPrice = table("| Order quantity | Price per envelope | Discount | Box price |", ["| 10 boxes or more | $0.080 | 10% | $72.00 |"]);
    assert.deepEqual(findingsOf(doc(EN_PRODUCT, listPrice), en), []);
  });

  it("is not read without a stated count, with two different counts, or with a price per another unit", () => {
    const tier = table(JA_TIER, ["| 100箱以上 | 6.4円 | 20% | 6,600円 | 7,260円 |"]);
    assert.deepEqual(findingsOf(doc(tier)), []);
    const two = table("| 項目 | 内容 |", ["| 1箱の入数 | 1,000枚 |", "| 1ケースの入数 | 500枚 |"]);
    assert.deepEqual(findingsOf(doc(two, tier)), []);
    const perSheet = table("| ご注文数 | 1冊の単価（税抜） | 1箱の価格（税抜） |", ["| 100箱以上 | 6.4円 | 6,600円 |"]);
    assert.deepEqual(findingsOf(doc(JA_PRODUCT, perSheet)), []);
    const enOther = table("| Order quantity | Price per sheet | Box price |", ["| 100 boxes or more | $0.064 | $66.00 |"]);
    assert.deepEqual(findingsOf(doc(EN_PRODUCT, enOther), en), []);
  });

  it("a number in another column than the discount keeps the row out", () => {
    const shipping = table("| ご注文数 | 1枚の単価（税抜） | 送料 | 1箱の価格（税抜） |", ["| 100箱以上 | 6.4円 | 500円 | 6,900円 |"]);
    assert.deepEqual(findingsOf(doc(JA_PRODUCT, shipping)), []);
  });
});
