import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { readMarkdown } from "../packages/chaff/src/markdown-read.ts";
import { extractFacts } from "../packages/chaff/src/compare/extract.ts";
import { outcomeOf } from "../packages/chaff/src/compare/outcome.ts";
import { exactly, isAtMost, powerBetween } from "../packages/chaff/src/compare/exact-number.ts";
import type { Extraction } from "../packages/chaff/src/compare/atom.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// chaff compare: how many, and of what. Every text here is written for the test.

const factsOf = (adapter: LanguageAdapter, source: string): Extraction => {
  const doc = buildDocument("a.md", source, adapter, { jargon: [], requiredSections: [], names: [] });
  return extractFacts({ doc, root: readMarkdown(doc.source).root, structure: adapter.structure, names: [] });
};

const isSame = (adapter: LanguageAdapter, one: string, other: string): boolean =>
  outcomeOf({ path: "a.md", extraction: factsOf(adapter, one) }, { path: "b.md", extraction: factsOf(adapter, other) }).ok;

const numbersOf = (adapter: LanguageAdapter, source: string): string[] =>
  factsOf(adapter, source).atoms.flatMap((atom) => (atom.kind === "number" ? [`${atom.key}|${atom.text}`] : []));

type Pair = readonly [LanguageAdapter, string, string];

before(async () => {
  await ja.prepare?.({ pos: true });
  await en.prepare?.({ pos: true });
});

describe("a number whose size or unit changed is reported", () => {
  const changed: readonly Pair[] = [
    [en, "The trip takes 3 million minutes.", "The trip takes 3,000,000 hours."],
    [en, "Wait 2 million minutes.", "Wait 2 million hours."],
    [en, "We raised $2 million.", "We gained 2000000 users."],
    [ja, "来場者は2万を超えた。", "売上は2万円を超えた。"],
    [ja, "予算は2万ドル。", "予算は2万  円。"],
    [en, "We spent $2-3 million.", "We spent $2,000,000 to £3,000,000."],
    [en, "We paid $2m–3m.", "We paid $2m–3b."],
    [en, "We paid $2–3m.", "We paid $2,000,000–$3."],
    [en, "We raised USD 2–USD 3 million.", "We raised USD 2 to USD 3000000."],
    [en, "Sales fell from $3 to $2 million.", "Sales fell from $3 to $2,000,000."],
    [en, "Shares: 1.234567890123456 million.", "Shares: 1.234567890123457 million."],
    [en, "Order 9007199254740992.", "Order 9007199254740993."],
    [en, "The price is $**3 million**.", "The price is £**3 million**."],
    [en, "Pay 3 million **dollars**.", "Pay 3 million **euros**."],
    [en, "We need 3 million dollars.", "We need 3 million  euros."],
    [ja, "予算は2百万**円**。", "予算は2百万**ドル**。"],
    [ja, "約2億  円。", "約2億  ドル。"],
    [en, "We bought $2M Acme stock.", "We bought $2M Tesla stock."],
    [en, "Pay $2\u00A0million.", "Pay $2\u00A0billion."],
    [ja, "会場2 千葉駅。", "会場2 千代田区。"],
    [en, "> Wait 3\n> minutes.", "> Wait 3\n> hours."],
  ];
  changed.forEach(([adapter, first, second]) => {
    it(`${first} | ${second}`, () => {
      const [there, back] = [isSame(adapter, first, second), isSame(adapter, second, first)];
      assert.deepEqual([there, back], [false, false]);
    });
  });
});

describe("a number written in another way is the same number", () => {
  const same: readonly Pair[] = [
    [en, "Spend $3-5m.", "Spend $3m to $5m."],
    [en, "We raised USD 2–USD 3 million.", "We raised USD 2 million to USD 3 million."],
    [en, "Sales fell from $3 to $2 million.", "Sales fell from $3 million to $2 million."],
    [ja, "利用者は3から2万人に減少。", "利用者は3万人から2万人に減少。"],
    [en, "Pay $2\u00A0million.", "Pay $2 million."],
    [en, "We saw 2 Million Dollar Baby posters.", "We saw 2 posters for Million Dollar Baby."],
    [en, "We hired 2 Million Dollar Club members.", "We hired 2 members of the Million Dollar Club."],
    [ja, "会場2 千葉駅。", "千葉駅は会場2。"],
    [ja, "予算は**2**万円。", "予算は2万円。"],
    [ja, "予算は**2**億円。", "予算は2億円。"],
    [ja, "予算は**2**万〜**3**万円。", "予算は2万〜3万円。"],
    [ja, "約2.5百万を超えた。", "約２．５百万を超えた。"],
    [ja, "予算は1.1億円。", "予算は1.1**億**円。"],
    [ja, "約２，４００百万円。", "約2400百万円。"],
    [en, "Raised $2m.", "Raised $2 m."],
    [en, "Pay 30GB.", "Pay 30 GB."],
    [en, "We sold $20 T-shirts.", "The T-shirts we sold cost $20."],
    [ja, "予算は22億9214万円。", "予算は**22億**9214万円。"],
  ];
  same.forEach(([adapter, first, second]) => {
    it(`${first} | ${second}`, () => {
      const [there, back] = [isSame(adapter, first, second), isSame(adapter, second, first)];
      assert.deepEqual([there, back], [true, true]);
    });
  });
});

describe("exact decimals", () => {
  it("multiplies without rounding, and spells one value one way", () => {
    assert.equal(exactly("1.234567890123456", 6), "1234567.890123456");
    assert.equal(exactly("9007199254740993"), "9007199254740993");
    assert.equal(exactly("1.1", 6), "1100000");
    assert.equal(exactly("１，２００．５０"), "1200.5");
    assert.equal(exactly("007"), "7");
    assert.equal(exactly("0.05"), "0.05");
  });

  it("reads a power of ten between two numbers, and no other", () => {
    assert.deepEqual([powerBetween(20_000, 2), powerBetween(110_000_000, 1.1), powerBetween(0, 0)], [4, 8, 0]);
    assert.deepEqual([powerBetween(1.5, 1), powerBetween(0.5, 5), powerBetween(5, 0)], [undefined, undefined, undefined]);
  });

  it("compares decimals of different lengths", () => {
    assert.equal(isAtMost("2.5", "3"), true);
    assert.equal(isAtMost("3", "2.5"), false);
    assert.equal(isAtMost("1000", "1000"), true);
  });
});

describe("what the report shows", () => {
  it("one number for one amount, with its word of magnitude", () => {
    assert.deepEqual(numbersOf(en, "We raised $2M."), ["2000000 $|2M"]);
    assert.deepEqual(numbersOf(ja, "予算は2万円。"), ["20000 円|2万円"]);
    assert.equal(numbersOf(ja, "予算は**2**万円。").length, 1);
  });

  it("a wrapped amount as the source writes it, so grade finds it in its sentence", () => {
    assert.deepEqual(numbersOf(en, "We spent $3\nmillion."), ["3000000 $|3\nmillion"]);
  });

  it("the name beside a letter of magnitude", () => {
    const names = factsOf(en, "We bought $2M Acme stock.").atoms.flatMap((atom) => (atom.kind === "name" ? [atom.text] : []));
    assert.deepEqual(names, ["Acme"]);
  });
});
