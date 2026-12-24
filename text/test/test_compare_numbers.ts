import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { readMarkdown } from "../packages/chaff/src/markdown-read.ts";
import { extractFacts } from "../packages/chaff/src/compare/extract.ts";
import { outcomeOf } from "../packages/chaff/src/compare/outcome.ts";
import { atomJson } from "../packages/chaff/src/compare/render.ts";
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

/** Asks only the numbers: kB is read as a name as well. */
const hasSameNumbers = (adapter: LanguageAdapter, one: string, other: string): boolean => {
  const { dropped, added } = outcomeOf({ path: "a.md", extraction: factsOf(adapter, one) }, { path: "b.md", extraction: factsOf(adapter, other) });
  return [...dropped, ...added].every((atom) => atom.kind !== "number");
};

const isUnitOfItsSymbol = (adapter: LanguageAdapter, name: string, symbol: string): boolean => {
  const say = (unit: string): string => (adapter === ja ? `値は5${unit}です。` : `The value is 5 ${unit}.`);
  const countedOf = (unit: string): string | undefined => factsOf(adapter, say(unit)).atoms.find((atom) => atom.kind === "number")?.counted;
  const other = symbol === "mg" ? "km" : "mg";
  return (
    countedOf(name) === symbol.normalize("NFKC").toLowerCase() &&
    hasSameNumbers(adapter, say(name), say(symbol)) &&
    !hasSameNumbers(adapter, say(name), say(other))
  );
};

const numbersOf = (adapter: LanguageAdapter, source: string): string[] =>
  factsOf(adapter, source).atoms.flatMap((atom) => (atom.kind === "number" ? [`${atom.key}|${atom.text}`] : []));

type Pair = readonly [LanguageAdapter, string, string];

before(async () => {
  await ja.prepare?.({ pos: true });
  await en.prepare?.({ pos: true });
});

describe("a number whose size or unit changed is reported", () => {
  const changed: readonly Pair[] = [
    [en, "We expect US$2–US$3 million.", "We expect US$2–US$3,000,000."],
    [en, "Sales ranged from $2 to 3 million in June.", "Sales ranged from $2 to 3,000,000 in June."],
    [en, "We raised $2 m last year.", "We raised $2 last year."],
    [en, "We have 2 million-strong teams.", "We have 2 strong teams."],
    [en, "M | V\n--- | ---\nPrice | $2\nMillion shares | 4", "| M | V |\n| --- | --- |\n| Price | $2,000,000 |\n| Million shares | 4 |"],
    [en, "We sold 2 million\u2011dollar homes.", "We sold 2,000,000 homes."],
    [en, "We expect $2 – 3m in sales.", "We expect $2 – 3b in sales."],
    [en, "We spent $2 mln on equipment.", "We spent $2 bln on equipment."],
    [en, "We shipped 2 million-plus units.", "We shipped 2 units."],
    [en, "We raised $2MM.", "We raised $2tn."],
    [en, "We raised $2K.", "We raised $2."],
    [ja, "2乃至3名。", "2斤。3名。"],
    [ja, "売上は$2 thousand。", "売上は$2。"],
    [en, "We paid $2 to 3 million people.", "We paid $2,000,000 to 3 million people."],
    [en, "We raised $2 to\n$3 million.", "We raised $2 to $3,000,000."],
    [en, "We raised $2–\n$3 million.", "We raised $2 to $3,000,000."],
    [en, "Debt: $12,345,678,901,234.", "Debt: $12,345,678,901,235."],
    [en, "Debt: $12345678901234567.", "Debt: $12345678901234568."],
    [ja, "売上は**2**万円。", "売上は2万ユニット。"],
    [en, "We have 2 Million Active Users.", "We have 2 Billion Active Users."],
    [en, "The limit is .5 million.", "The limit is 5,000,000."],
    [en, "The rate is .5 percent.", "The rate is 5 percent."],
    [ja, "会場は第2千葉ビル。", "会場は第2千代田ビル。"],
    [en, "We sold 2 million-dollar homes.", "We sold 2,000,000 homes."],
    [en, "We sold $20 M size shirts.", "We sold $20 million worth of shirts."],
    [en, "Wait 3 business\ndays.", "Wait 3 calendar\ndays."],
    [en, "Wait 3 business **days**.", "Wait 3 hours."],
    [ja, "売上は２．５ 万円。", "売上は２．５ 億円。"],
    [en, "Wait ３ minutes.", "Wait ３ hours."],
    [en, "We paid $２m.", "We paid $２b."],
    [en, "We paid $２.", "We paid £２."],
    [en, "We raised $2 mln.", "We raised $2 bln."],
    [ja, "売上は$2 trillion。", "売上は$2。"],
    [en, "We paid $2\tm.", "We paid $2\tb."],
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
    [en, "We expect US$2–US$3 million.", "We expect US$2 million–US$3 million."],
    [en, "We expect US$2–US$3 million.", "We expect US$2–3 million."],
    [ja, "予算は￥2〜￥3万。", "予算は¥2〜¥3万。"],
    [en, "We expect $2 to 3 million in sales.", "We expect $2–3 million in sales."],
    [en, "Sales ranged from $2 to 3 million in June.", "Sales ranged from $2 to $3 million in June."],
    [en, "The rent is $2–3k per month.", "The rent is $2 to 3k per month."],
    [en, "We raised $2M in funding.", "We raised $2 M in funding."],
    [en, "We raised $2 M in funding.", "We raised $2 M."],
    [en, "We raised $2 million.", "We raised $2&nbsp; million."],
    [en, "We paid $2 million.", "We paid $2&nbsp;\n   million."],
    [en, "We paid $2 million.", "We paid $2&#160;million."],
    [ja, "売上は2億円。", "売上は2&#160;億円。"],
    [ja, "項目 | 数値\n--- | ---\n単価 | 2\n万円換算 | 4", "| 項目 | 数値 |\n| --- | --- |\n| 単価 | 2 |\n| 万円換算 | 4 |"],
    [en, "We sold 2 million\u2011dollar homes.", "We sold 2 homes worth a million dollars each."],
    [en, "We sold $20 T\u2011shirts.", "We sold T\u2011shirts for $20."],
    [en, "We raised $2–3 million last year.", "We raised $2 – 3 million last year."],
    [en, "We expect $2–3 million in sales.", "We expect $2–\n3 million in sales."],
    [en, "We expect $2 to $3 million.", "We expect $2 to\n$**3** million."],
    [en, "We raised $2bn last year.", "We raised $2 bn last year."],
    [en, "We raised $2 mln last year.", "We raised $2 million last year."],
    [en, "The firm has 2 million-plus subscribers.", "The firm has 2 million+ subscribers."],
    [en, "We raised $2 million.", "We raised $2&nbsp;million."],
    [en, "We paid $2 to 3 million people.", "We paid 3 million people $2."],
    [en, "We raised $2 to\n$3 million.", "We raised $2 to $3 million."],
    [en, "We have 2 Million Active Users.", "We have 2 million Active Users."],
    [en, "The limit is .5 million.", "The limit is 500,000."],
    [en, "The rate is .5 percent.", "The rate is 0.5 percent."],
    [en, "We bought 2 million-dollar houses.", "We bought 2 houses worth a million dollars each."],
    [en, "We sold $20 M size shirts.", "We sold size M shirts for $20."],
    [en, "Wait 3 business\ndays.", "Wait 3 business days."],
    [ja, "予算は**2百**万円。", "予算は2百万円。"],
    [ja, "予算は2百**万円**。", "予算は2百万円。"],
    [ja, "予算は2**千**万円。", "予算は2千万円。"],
    [ja, "売上は２．５ 万円。", "売上は2.5万円。"],
    [en, "Wait ３ minutes.", "Wait 3 minutes."],
    [en, "We raised $2 mln.", "We raised $2 million."],
    [en, "We raised $2m.", "We raised $2\tm."],
    [en, "Spend $3-5m.", "Spend $3m to $5m."],
    [en, "We raised USD 2–USD 3 million.", "We raised USD 2 million to USD 3 million."],
    [en, "Sales fell from $3 to $2 million.", "Sales fell from $3 million to $2 million."],
    [ja, "利用者は3から2万人に減少。", "利用者は3万人から2万人に減少。"],
    [en, "Pay $2\u00A0million.", "Pay $2 million."],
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

  it("a decimal that opens with its point", () => {
    assert.deepEqual(numbersOf(en, "Use .5 percent."), ["0.5 percent|.5"]);
    assert.deepEqual(numbersOf(en, "Use .5%."), ["0.5 %|.5%"]);
  });

  it("the name beside a letter of magnitude", () => {
    const names = factsOf(en, "We bought $2M Acme stock.").atoms.flatMap((atom) => (atom.kind === "name" ? [atom.text] : []));
    assert.deepEqual(names, ["Acme"]);
  });
});

/** Every way to take one part from each list, in order. */
const combined = (...parts: readonly (readonly string[])[]): string[][] =>
  parts.reduce<string[][]>((rows, choices) => rows.flatMap((row) => choices.map((choice) => [...row, choice])), [[]]);

describe("every spelling of one range is one pair of amounts", () => {
  const keysOf = (adapter: LanguageAdapter, source: string): ReadonlySet<string> =>
    new Set(factsOf(adapter, source).atoms.flatMap((atom) => (atom.kind === "number" ? [atom.key] : [])));

  ["$", "US$", "£"].forEach((currency) => {
    it(`in English, with ${currency}: joiner, second currency, magnitude and what follows`, () => {
      const unit = currency.slice(-1);
      combined([`${currency}2`], ["–", " – ", " to ", " to\n"], ["3", `${currency}3`], [" million", "m", " mn"], [".", " in sales."]).forEach((parts) => {
        const source = `We expect ${parts.join("")}`;
        assert.deepEqual(keysOf(en, source), new Set([`2000000 ${unit}`, `3000000 ${unit}`]), source);
      });
    });
  });

  it("in Japanese: joiner, magnitude, marks of bold and width", () => {
    combined(["2", "2万", "**2**", "２", "2万円"], ["〜", "から", " 〜 ", "〜\n"], ["3万円", "**3**万円", "３万円"]).forEach((parts) => {
      const source = `見込みは${parts.join("")}です。`;
      assert.deepEqual(keysOf(ja, source), new Set(["20000 円", "30000 円"]), source);
    });
  });
});

describe("amounts and ranges put together from several words", () => {
  const changedForms: readonly Pair[] = [
    [en, "It takes between 2 and 3 minutes.", "It takes 3 minutes. We sell 2 kinds."],
    [en, "It costs between $2 and $3 million.", "It costs between $2 and $3,000,000."],
    [en, "We paid 2bn dollars.", "We paid 2m dollars."],
    [en, "We raised $2 to 3 million dollars.", "We raised $2 to 3,000,000 dollars."],
    [en, "We raised $2 <em>million</em>.", "We raised $2 <em>billion</em>."],
    [ja, "ゆでる時間は2、3分です。", "ゆでる時間は3分です。塩は2杯です。"],
    [ja, "ゆでる時間は二、三分です。", "ゆでる時間は三分です。"],
    [ja, "ゆでる時間は二〜三分です。", "ゆでる時間は三分です。"],
    [ja, "費用は2万5千円です。", "費用は2万6千円です。"],
    [ja, "費用は2万円と5千円です。", "費用は2万5千円です。"],
    [ja, "利益は3億1143万余円です。", "利益は3億1144万余円です。"],
    [ja, "利益は7億9千2百万円です。", "利益は7億9千2百円です。"],
    [ja, "参加者は2百名です。", "参加者は2名です。"],
    [ja, "費用は<b>2万</b>円です。", "費用は<b>2億</b>円です。"],
  ];
  const sameForms: readonly Pair[] = [
    [en, "It takes between 2 and 3 minutes.", "It takes 2 to 3 minutes."],
    [en, "It costs between $2 and $3 million.", "It costs $2–3 million."],
    [en, "We paid 2bn dollars.", "We paid 2 billion dollars."],
    [en, "We raised $2 to 3 million dollars.", "We raised $2 million to 3 million dollars."],
    [en, "We raised $2 <em>million</em>.", "We raised $2 million."],
    [ja, "ゆでる時間は2、3分です。", "ゆでる時間は2〜3分です。"],
    [ja, "ゆでる時間は二、三分です。", "ゆでる時間は2、3分です。"],
    [ja, "ゆでる時間は二〜三分です。", "ゆでる時間は2〜3分です。"],
    [ja, "費用は二〜三万円です。", "費用は2万〜3万円です。"],
    [ja, "費用は2万5千円です。", "費用は25,000円です。"],
    [ja, "費用は２万５千円です。", "費用は二万五千円です。"],
    [ja, "利益は3億1143万余円です。", "利益は311,430,000円余りです。"],
    [ja, "利益は7億9千2百万円です。", "利益は792,000,000円です。"],
    [ja, "予算は1兆2000億円です。", "予算は1,200,000,000,000円です。"],
    [ja, "費用は2万5千〜3万円です。", "費用は25,000円〜30,000円です。"],
    [ja, "参加者は2百名です。", "参加者は200名です。"],
    [ja, "費用は<b>2万</b>円です。", "費用は2万円です。"],
  ];

  changedForms.forEach(([adapter, one, other]) => {
    it(`${one} → ${other}`, () => assert.equal(isSame(adapter, one, other), false));
  });
  sameForms
    .flatMap(([adapter, one, other]): Pair[] => [
      [adapter, one, other],
      [adapter, other, one],
    ])
    .forEach(([adapter, one, other]) => {
      it(`${one} = ${other}`, () => assert.equal(isSame(adapter, one, other), true));
    });
});

describe("numbers that only look like one amount or a range", () => {
  const read: readonly (readonly [LanguageAdapter, string, readonly string[]])[] = [
    [en, "Read pages 2 and 3 minutes later.", ["3 minutes", "2 "]],
    [en, "The part is 2m long.", ["2 "]],
    [en, "Take 2<br>minutes.", ["2 minutes"]],
    [en, "Rooms: 2<br>Meetings: 3", ["2 ", "3 "]],
    [ja, "図2、3分後の様子。", ["3 分", "2 "]],
    [ja, "2、5分後に戻る。", ["5 分", "2 "]],
    [ja, "唯一、二人が残った。", ["2 人"]],
    [ja, "一、二人以上で行う。", ["2 人"]],
    [ja, "一、準備をする。\n\n二、三名以上で行う。", ["3 名"]],
    [ja, "図二、三分後の様子。", ["3 分"]],
    [ja, "期間は二、三、四日です。", ["4 日"]],
    [ja, "売上は2万 5月は休み。", ["20000 ", "5 月"]],
    [ja, "会議は12、3月に開く。", ["12 ", "3 月"]],
    [ja, "会議は12、3時に開く。", ["12 "]],
    [ja, "図12、3人の写真。", ["12 ", "3 人"]],
    [ja, "2022、3人が参加した。", ["2022 ", "3 人"]],
    [ja, "会場は12、5人です。", ["12 ", "5 人"]],
    [ja, "参加は12、3人です。", ["12 ", "3 人"]],
    [ja, "参加者は十二、三人です。", ["3 人"]],
    [ja, "受付番号：十二、三人で参加。", ["3 人"]],
    [ja, "> 会場：新宿第2千葉ビル", ["2 "]],
    [ja, "準備が整い次第二、三人で出発します。", ["3 人", "2 人"]],
    [ja, "2、3万世帯停電。", ["2 ", "30000 "]],
    [ja, "休館日は毎月十二、三日です。", ["3 日"]],
    [ja, "会場は十二、三階です。", ["3 階"]],
    [ja, "費用は2万<br>5千円です。", ["20000 ", "5000 円"]],
    [ja, "数量と単価は2<br>千円です。", ["2 ", "1000 円"]],
    [ja, "期間は十〜十二、三人です。", ["3 人"]],
    [ja, "費用は1万2、5千円です。", ["10000 ", "2 ", "5000 円"]],
    [ja, "図十二、三分後の様子。", ["3 分"]],
    [ja, "会場は第2千葉ビルです。", ["2 "]],
    [ja, "第3千年紀に入る。", ["3 "]],
    [ja, "定員は3<br>5人が参加。", ["3 ", "5 人"]],
    [ja, "定員は3人<br>4台です。", ["3 人", "4 台"]],
    [en, "Rooms 2<br>3 dollars each.", ["2 ", "3 dollars"]],
    [ja, "２　十年間の計画を立てる。", ["2 "]],
    [ja, "数は2、3、4分です。", ["2 ", "3 ", "4 分"]],
  ];
  read.forEach(([adapter, source, keys]) => {
    it(source, () => {
      const found = factsOf(adapter, source).atoms.flatMap((atom) => (atom.kind === "number" ? [atom.key] : []));
      assert.deepEqual(new Set(found), new Set(keys));
    });
  });

  it("shows a joined amount with its unit", () => {
    assert.deepEqual(numbersOf(ja, "費用は2万5千円です。"), ["25000 円|2万5千円"]);
    assert.deepEqual(new Set(numbersOf(ja, "ゆでる時間は二〜三分です。")), new Set(["2 分|二", "3 分|三分"]));
  });
});

describe("the same amount or range in the spellings a rewrite may choose", () => {
  const spellings: readonly (readonly [LanguageAdapter, readonly string[], readonly string[]])[] = [
    [ja, ["12000 円", "13000 円"], ["費用は1万2、3千円です。", "費用は１万２、３千円です。", "費用は1万2千円〜1万3千円です。"]],
    [ja, ["25000 円"], ["費用は2万5千 <br> 円です。", "費用は2万5千<br>円です。", "| 費用 |\n| --- |\n| 25,000<br />円 |"]],
    [en, ["2000000 dollars"], ["We paid 2<br>million dollars.", "We paid 2 million<br>dollars."]],
    [ja, ["25000 人"], ["対象は2万5千<br>人です。", "対象は25,000<br>人"]],
    [ja, ["2 ", "3 "], ["容量は2、3GBです。", "容量は2〜3GBです。"]],
    [ja, ["25000 "], ["対象は2万5千世帯です。", "対象は25,000世帯です。"]],
    [ja, ["120000000 円"], ["費用は1億2000万円です。", "費用は1億2000 万円です。", "費用は1億2 千万円です。", "費用は1億\n2000万円です。"]],
    [
      ja,
      ["25000 円"],
      [
        "費用は2万5千円です。",
        "費用は２万５，０００円です。",
        "費用は2万 5千円です。",
        "費用は2万\n5千円です。",
        "費用は2万5\n千円です。",
        "> 😀費用は2万\n> 5千円です。",
      ],
    ],
    [ja, ["200000 円", "300000 円"], ["費用は二十〜三十万円です。", "費用は二十万〜三十万円です。", "費用は20〜30万円です。"]],
    [ja, ["250000 円", "300000 円"], ["費用は二十五〜三十万円です。", "費用は二十五万〜三十万円です。"]],
    [
      ja,
      ["2 分", "3 分"],
      ["期間は二〜三分です。", "期間は二から三分です。", "期間は二ないし三分です。", "二、三分待つ。", "期間は2，3分です。", "期間は2、 3分です。"],
    ],
    [ja, ["20000 円", "30000 円"], ["費用は二から三万円です。", "費用は二〜三万円です。", "費用は二、三万円です。"]],
    [en, ["2000000000 dollars", "3000000000 dollars"], ["We paid 2bn to 3bn dollars.", "We paid 2 to 3bn dollars.", "We paid between 2bn and 3bn dollars."]],
    [en, ["2 minutes", "3 minutes"], ["It takes between 2 and 3 minutes.", "It takes between 2 & 3 minutes."]],
    [ja, ["311430000 円"], ["利益は3億1143万余円です。"]],
  ];
  const cases = spellings.flatMap(([adapter, keys, sources]) => sources.map((source) => ({ adapter, keys, source })));
  cases.forEach(({ adapter, keys, source }) => {
    it(`${source}: ${keys.join(", ")}`, () => {
      const found = factsOf(adapter, source).atoms.map((atom) => atom.key);
      assert.deepEqual(new Set(found), new Set(keys));
      assert.equal(found.length, keys.length);
    });
  });

  it("reads a currency the structure reader does not know as no other currency", () => {
    ["pounds", "pesos", "rupees", "euros"].forEach((other) => assert.equal(isSame(en, "We paid 2bn dollars.", `We paid 2 billion ${other}.`), false, other));
    assert.equal(isSame(ja, "費用は2万5千円です。", "費用は2万5千香港ドルです。"), false);
    assert.equal(isSame(en, "We paid 2bn dollars.", "We paid 2bn US dollars."), true);
    assert.equal(isSame(en, "We paid between 2 and 3 million dollars.", "We paid between 2 and 3 million US dollars."), true);
    assert.equal(isSame(en, "We paid between 2 and 3 million dollars.", "We paid between 2 and 3 million Canadian dollars."), false);
  });

  it("reports a magnitude lost behind a space or at one end of a range", () => {
    assert.equal(isSame(ja, "費用は1億2000 万円です。", "費用は1億2000円です。"), false);
    assert.equal(isSame(ja, "費用は二十〜三十万円です。", "費用は二十円〜三十万円です。"), false);
    assert.equal(isSame(en, "We paid 2bn to 3bn dollars.", "We paid 2m to 3bn dollars."), false);
  });

  it("shows the currency of an amount in the report", () => {
    assert.deepEqual(numbersOf(en, "We paid 2bn dollars."), ["2000000000 dollars|2bn dollars"]);
  });
});

describe("an amount put together, whose unit is changed", () => {
  const changed: readonly (readonly [LanguageAdapter, string, string])[] = [
    [ja, "対象は2万5千世帯です。", "対象は25000GBです。"],
    [ja, "容量は25000MBです。", "容量は25000GBです。"],
    [ja, "対象は25000人です。", "対象は25000GBです。"],
    [en, "It covers 5 households.", "It covers 5 GB."],
    [ja, "費用は1万2、3千円です。", "費用は2、3千円です。"],
    [ja, "費用は1万2、3千円です。", "費用は2万2、3千円です。"],
    [ja, "参加は十二、三人です。", "参加は二、三人です。"],
    [ja, "会場は第2千葉ビルです。", "会場は第3千葉ビルです。"],
    [ja, "費用は2万5千<br>円です。", "費用は3万5千<br>円です。"],
    [en, "We paid 2bn pesos.", "We paid 2 billion rupees."],
    [en, "We paid between 2 and 3 million pesos.", "We paid between 2 million and 3 million rupees."],
    [en, "Revenue was 2bn dollars.", "Revenue was 2 billion rubles."],
    [en, "Revenue was 2bn dollars.", "Revenue was 2 billion kronor."],
    [en, "We issued 2bn dollars.", "We issued 2 billion shares."],
    [en, "It was a 2bn-dollar deal.", "It was a 2m-dollar deal."],
    [en, "It takes between 2 and 3 minutes.", "It takes between 2 and 3 hours."],
    [en, "It takes 2 to 3 minutes.", "It takes 2 to 3 shares."],
    [en, "We issued 2 million dollar-denominated bonds.", "We issued $2,000,000 in bonds."],
    [en, "We issued 2 million euro-denominated bonds.", "We issued 2,000,000 euros in bonds."],
    [en, "We issued 2m dollar-denominated bonds.", "We issued 2 million dollars in bonds."],
    [en, "We paid 2bn (in euros).", "We paid 2bn (in dollars)."],
    [en, "Latency is 2 to 3 minutes.", "Latency is 2 to 3 ms."],
    [en, "We raised 2bn euros.", "We raised 2bn in yen."],
    [en, "We shipped 2m pounds of grain.", "We paid £2 million."],
    [ja, "費用は2〜3万5000円です。", "費用は2円〜3万5000円です。"],
    [ja, "売上は2〜3億5000万円です。", "売上は2円〜3億5000万円です。"],
    [ja, "費用は二〜三万五千円です。", "費用は二円〜三万五千円です。"],
    [en, "The total was 2 to 3 dollars.", "The total was 2 to 3 people."],
    [ja, "費用は2万5千円です。", "費用は2万\n5千世帯です。"],
    [en, "We paid $2 to 3 million US dollars.", "We paid $2 and then 3 million US dollars."],
    [ja, "対象は2万5千人です。", "対象は25000世帯です。"],
    [ja, "利用者は2万5千人です。", "利用者は25000アカウントです。"],
    [ja, "費用は2万5千円です。", "費用は2万5千万円です。"],
  ];
  changed.forEach(([adapter, before, after]) => {
    it(`${before} / ${after}`, () => assert.deepEqual([isSame(adapter, before, after), isSame(adapter, after, before)], [false, false]));
  });

  const kept: readonly (readonly [LanguageAdapter, string, string])[] = [
    [ja, "対象は25000世帯です。", "世帯の対象は25000です。"],
    [ja, "容量は25GBです。", "容量は25ギガバイトです。"],
    [ja, "容量は25 GBです。", "容量は２５ＧＢです。"],
    [en, "It covers 5 guests.", "It covers 5 attendees."],
    [en, "We sold 5 widgets in June.", "In June, sales of widgets reached 5."],
    [ja, "費用は2万5千<br>円です。", "費用は25,000円です。"],
    [ja, "会場は第2千葉ビルです。", "会場は第2 千葉ビルです。"],
    [en, "We paid 2bn dollars.", "We paid 2 billion US dollars."],
    [en, "The deal was worth 2bn dollars.", "It was a 2bn-dollar deal."],
    [en, "We paid 2bn dollars.", "We paid 2bn in US dollars."],
    [en, "It takes between 2 and 3 minutes.", "It takes between 2 and 3 min."],
    [en, "We paid $2 to 3 million dollars.", "We paid $2 to 3 million US dollars."],
    [en, "It takes between 2 and 3 hours.", "It takes 2-3 hrs."],
    [en, "We raised 2bn euros.", "We raised 2bn in euros."],
    [en, "We paid 2bn in euros.", "We paid 2bn (in euros)."],
    [en, "Downtime was between 2 and 3 hours.", "Downtime was between 2 and 3 h."],
    [ja, "来場者は2万5000人です。", "来場者は2万 5000人です。"],
    [ja, "来場者は2万5000人です。", "来場者は2万　5000人です。"],
    [ja, "費用は2万50円です。", "費用は2万\n50円です。"],
    [en, "We paid 2bn yen.", "We paid 2bn in yen."],
    [en, "We paid 2bn pounds.", "We paid 2bn in pounds."],
    [en, "We paid 2bn dollars.", "We paid 2bn (US dollars)."],
    [en, "We shipped 2m pounds of grain.", "We shipped 2m lbs of grain."],
    [ja, "費用は2〜3万5000円です。", "費用は2万〜3万5000円です。"],
    [ja, "売上は2〜3億5000万円です。", "売上は2億〜3億5000万円です。"],
    [ja, "費用は二〜三万五千円です。", "費用は二万〜三万五千円です。"],
    [ja, "費用は二十〜三十五万円です。", "費用は二十万〜三十五万円です。"],
    [ja, "費用は2万5000円です。", "費用は2万 5000 円です。"],
    [ja, "対象は2〜3香港ドルです。", "対象は2、3香港ドルです。"],
    [ja, "件数は2万5千、3万です。", "件数は2万5千と3万です。"],
    [ja, "対象は2万5千人です。", "対象は25,000人です。"],
    [ja, "対象は2万5000人です。", "対象は2万\n5000人です。"],
  ];
  kept.forEach(([adapter, before, after]) => {
    it(`${before} = ${after}`, () => assert.deepEqual([isSame(adapter, before, after), isSame(adapter, after, before)], [true, true]));
  });

  it("names the currency of an amount in its key and its text", () => {
    assert.deepEqual(numbersOf(en, "We paid 2bn pesos."), ["2000000000 MXN|2bn pesos"]);
    assert.deepEqual(numbersOf(en, "We paid 2bn (US dollars)."), ["2000000000 USD|2bn (US dollars)"]);
    assert.deepEqual(numbersOf(en, "(We paid 2bn pesos)"), ["2000000000 MXN|2bn pesos"]);
  });

  it("keeps a year behind a space apart from the number before it", () => {
    assert.equal(
      numbersOf(ja, "売上は2万 2024年は好調です。").some((fact) => fact.startsWith("22024")),
      false,
    );
  });

  it("reads past one mark of excess only", () => {
    assert.deepEqual(numbersOf(ja, `参加者は2${"余".repeat(12_000)}名です。`), ["2 |2"]);
  });
});

describe("two numbers in a row that share no digits, units in words, and breaks between items", () => {
  const TABLE = "|項目|金額（円）|\n|---|---|\n|大人<br>子供|";
  const changed: readonly Pair[] = [
    [ja, "参加人数は12、30人です。", "参加人数は120〜130人です。"],
    [ja, "料金は12、300円。", "料金は1200円と1300円。"],
    [ja, "料金は12、3.5万円。", "料金は12.5万円と13.5万円。"],
    [ja, "毎月12、3日が休みです。", "毎月12日と13日が休みです。"],
    [ja, `${TABLE}2万<br>5000|`, `${TABLE}25000|`],
    [ja, "準備が整い次第2千世帯に配布します。", "準備が整い次第2世帯に配布します。"],
    [ja, "容量は5GBと5ギガバイトです。", "容量は5MBと5メガバイトです。"],
    [en, "The limits are 5 kg and 5 hours.", "The limits are 5 mg and 5 minutes."],
    [en, "The limits are 5 kg and 5 hours.", "The limits are 5 mg and 5 days."],
    [en, "The trip takes 5 mins.", "The trip takes 5 hr."],
    [en, "It covers 5 guests.", "It covers 5 households."],
    [en, "The dose is 5 mg.", "The dose is 5 kg."],
    [en, "We sold 2<br>Million tickets.", "We sold 2 tickets."],
    [en, "We sold 2<br>million tickets at 10:00.", "We sold 2 tickets at 10:00."],
    [ja, "定員は12、3人が応募した。", "定員は12人、13人が応募した。"],
    [ja, "定員は百二、三十五人です。", "定員は百二十五人と百三十五人です。"],
    [ja, "時間は5ミリ秒です。", "時間は5mgです。"],
    [ja, "例：二、三人で作業する。", "例：三人で作業する。"],
    [ja, "所要時間／二、三分", "所要時間／三分"],
    [ja, "準備が整い次第 二、三人で出発します。", "準備が整い次第 三人で出発します。"],
    [ja, "対象は5世帯以上です。", "対象は5人以上です。"],
    [ja, "1、概要\n2、3万世帯が停電。\n3、復旧状況", "1、概要\n2万〜3万世帯が停電。\n3、復旧状況"],
    [en, "The wait is 5 hr.", "The wait is 5 sec."],
    [en, "Dose: 5 mg/2 mL.", "Dose: 5 kg/2 mL."],
    [en, "The dose is 5 mg + 2 mg.", "The dose is 5 kg + 2 mg."],
    [en, "We paid 2 million in euros.", "We paid 2 million in dollars."],
    [en, "Fee: $5. Ages: 5–10.", "Fee: €5. Ages: 5–10."],
    [en, "Wait 5 seconds.", "Wait 5 hours."],
    [en, "Wait 5 sec.", "Wait 5 hr."],
    [en, "Give 5 students in second grade 5 seconds to answer.", "Give 5 students in second grade 5 hours to answer."],
    [en, "Take 5 mg daily.", "Take 5 kg daily."],
    [ja, "|予算|\n|---|\n|2、3<br>万円|", "|予算|\n|---|\n|2円〜3万円|"],
    [ja, "予算は2、3<br>万円です。", "予算は2円から3万円です。"],
    [ja, "予算は2、3<br>万円です。", "予算は2〜30,000円です。"],
    [ja, "|予算|\n|---|\n|2、3<br>万円|", "|予算|\n|---|\n|2〜30,000円|"],
    [ja, "|予算|\n|---|\n|2、3<br>万円|", "|予算（円）|\n|---|\n|2〜30,000|"],
    [ja, "|対象|\n|---|\n|2、3<br>万人|", "|対象（人）|\n|---|\n|2〜30,000|"],
    [en, "The wait is 1 hour.", "The wait is 1 minute."],
    [ja, "試験範囲は第二、三章です。", "試験範囲は三章のみです。"],
    [ja, "第二、三回の議事録です。", "三回の議事録です。"],
    [ja, "研修は第2、3週に実施。", "研修は2日目と3週目に実施。"],
    [ja, "参加者は、十二、三人です。", "参加者は、十四、五人です。"],
    [en, "The dose is 5 mg/day.", "The dose is 5 kg/day."],
    [en, "Take 5 mg a day.", "Take 5 kg a day."],
    [en, "We registered 5 children.", "We registered 5 teams."],
    [en, "We have 5 members.", "We have 5 groups."],
    [en, "Revenue in 2025: $2<br>million.", "Revenue in 2025: $2."],
    [en, "In 2025 we sold 2<br>million tickets.", "In 2025 we sold 2 tickets."],
    [en, "Q2 – $3<br>million", "Q2 – $3"],
    [en, "Revenue: $2 to $3<br>\nmillion.", "Revenue: $2 to $3<br>\nbillion."],
    [ja, "|予算|\n|---|\n|2万5千<br>円|", "|予算（円）|\n|---|\n|2万6千|"],
    [ja, "予算は2万5千<br>円。", "予算は2万5千<br>人。"],
    [ja, "|契約期間|\n|---|\n|2<br>ヶ月|", "契約期間は2年間です。"],
    [ja, "|契約期間|\n|---|\n|2<br>ヶ月|", "契約期間は3か月です。"],
    [ja, "|交換の目安|\n|---|\n|2万5千<br>キロ|", "|交換の目安|\n|---|\n|2万5千時間|"],
    [ja, "|交換の目安|\n|---|\n|2万5千<br>時間|", "|交換の目安|\n|---|\n|2万5千キロ|"],
    [ja, "|予算|\n|---|\n|2万5千<br>円|", "|予算|\n|---|\n|2万5千キロ|"],
    [ja, "|出力|\n|---|\n|2万5千<br>キロ|", "|出力|\n|---|\n|2万5千キロワット|"],
    [ja, "|工数|\n|---|\n|2万<br>人|", "|工数|\n|---|\n|2万人月|"],
    [ja, "|宿泊実績|\n|---|\n|2万<br>人|", "|宿泊実績|\n|---|\n|2万人泊|"],
    [ja, "|宿泊実績|\n|---|\n|2万<br>人以上|", "|宿泊実績|\n|---|\n|2万人泊以上|"],
    [ja, "|宿泊実績|\n|---|\n|2万<br>人|", "|宿泊実績|\n|---|\n|2万人泊突破|"],
    [ja, "|宿泊実績|\n|---|\n|2万<br>人|", "|宿泊実績|\n|---|\n|2万人泊相当|"],
    [ja, "|宿泊実績|順位|\n|---|---|\n|2万<br>人|2位|", "宿泊実績は2万人泊で2位。"],
    [ja, "|宿泊実績|順位|\n|---|---|\n|2万<br>人|2位|", "宿泊実績は二万人泊で2位。"],
    [ja, "|宿泊実績|\n|---|\n|2万<br>人まで|", "|宿泊実績|\n|---|\n|2万人泊まで|"],
    [ja, "|宿泊実績|\n|---|\n|2万<br>人|", "|宿泊実績|\n|---|\n|二万人泊|"],
    [en, "|Setup|Timeout|\n|---|---|\n|5 hours|5 min|", "|Setup|Timeout|\n|---|---|\n|5<br>hr|5 days|"],
    [en, "|Setup|Timeout|\n|---|---|\n|5 hours|5<br>min|", "|Setup|Timeout|\n|---|---|\n|5<br>hr|5 days|"],
    [ja, "|重さ|時間|\n|---|---|\n|5キロ|5<br>分|", "|重さ|時間|\n|---|---|\n|5時間|5分|"],
    [en, "|A|B|C|\n|---|---|---|\n|5 hours|5 min|5<br>GB|", "|A|B|C|\n|---|---|---|\n|5 hr|5 days|5<br>GB|"],
    [ja, "|充電|稼働|\n|---|---|\n|5時間|5min|", "|充電|稼働|\n|---|---|\n|5<br>hr|5日|"],
    [ja, "|工数|\n|---|\n|2万<br>人|", "|工数|\n|---|\n|2万人時|"],
    [ja, "|観察|\n|---|\n|2万5千<br>人|", "|観察|\n|---|\n|2万5千人・年|"],
    [ja, "|保証|納期|\n|---|---|\n|3<br>年|3<br>日|", "|保証|納期（日）|\n|---|---|\n|3か月|3|"],
    [en, "|Break|Trial|\n|---|---|\n|5<br>minutes|5<br>days|", "|Break|Trial (days)|\n|---|---|\n|5 week break|5|"],
    [ja, "|数|\n|---|\n|2万<br>回|", "|数|\n|---|\n|2万回線|"],
    [ja, "|期間|\n|---|\n|2千<br>年|", "|期間|\n|---|\n|2千年度|"],
    [en, "|Duration|\n|---|\n|5<br>minutes|", "We offer a 5 day trial."],
    [ja, "|停電（世帯）|\n|---|\n|1万2、3千|", "|停電（世帯）|\n|---|\n|2万2、3千|"],
    [en, "Sales grew from $2 to $3<br>million.", "Sales grew from $2 to $3<br>billion."],
    [en, "Revenue: $2 million–$3<br>million.", "Revenue: $2 million–$3<br>billion."],
    [en, "- Founded in 2025\n- 2<br>million users", "- Founded in 2025\n- 2 users"],
    [ja, "対象は2<br>万5千<br>人です。", "対象は2万5千世帯です。"],
    [en, "In 2 to 3<br> days, 5 people join.", "In 2-3 weeks, 5 people join."],
    [en, "In 2-3<br>days we join.", "In 2-3 weeks we join."],
    [ja, "期間は2〜3<br>日です。", "期間は2〜3週間です。"],
    [en, "Delivery takes 2 to 3<br>days after payment.", "Delivery takes 2 to 3 weeks after payment."],
    [en, "Delivery takes between 2 and 3<br>days after payment.", "Delivery takes between 2 and 3 weeks after payment."],
    [ja, "期間は2から3<br>日です。", "期間は2から3週間です。"],
    [ja, "期間は2－3<br>日です。", "期間は2－3週間です。"],
    [ja, "期間は2〜3<br>週間程度です。", "期間は2〜3日程度です。"],
    [en, "Setup (hours): 2–3<br>Days on site: 5", "Setup: 2–3 days<br>Days on site: 5"],
    [ja, "所要時間（時間）：2〜3<br>5日以内に納品", "所要時間：2〜3日<br>5日以内に納品"],
    [en, "Expect a 2–3-day delay.", "Expect a delay of 2–3 weeks."],
    [ja, "|項目|目安|\n|---|---|\n|納期|2〜3（日）|", "|項目|目安|\n|---|---|\n|納期|2〜3週間|"],
    [ja, "|数|\n|---|\n|25,000<br>人|", "|数|\n|---|\n|25,000<br>円|"],
    [ja, "消費電力は5キロワットです。", "消費電力は5キロワット時です。"],
    [en, "Delay: 5 hours. Timeout: 5 min.", "Delay: 5 days. Timeout: 5 hr."],
    [ja, "充電は5時間。稼働は5min。", "充電は5hr。稼働は5日。"],
    [en, "Charge for 5 hours. Run for 5 hr 30 min.", "Charge for 5 hrs. Run for 5 days and 30 min."],
    [en, "Dose: 5 mg x 2 tablets.", "Dose: 5 kg x 2 tablets."],
    [en, "The link runs at 100 Mbps.", "The link runs at 100 Gbps."],
    [ja, "濃度は5ppmです。", "濃度は5ppbです。"],
    [ja, "|速度|\n|---|\n|100Mbps|", "|速度|\n|---|\n|100Gbps|"],
    [ja, "|量|\n|---|\n|5kWh|", "|量|\n|---|\n|5mAh|"],
    [ja, "重さは5kg・材質は鉄です。", "重さは5mg・材質は鉄です。"],
    [ja, "- 発送時期\n\n  一、二日で発送します。", "- 発送時期\n\n  二日で発送します。"],
    [ja, "|予算|\n|---|\n|2、**3<br>万円**|", "|予算（円）|\n|---|\n|2〜30,000|"],
    [ja, "|予算|\n|---|\n|**2**、3<br>万円|", "|予算（円）|\n|---|\n|2〜30,000|"],
    [ja, "|予算|\n|---|\n|[2](#a)、3<br>万円|", "|予算（円）|\n|---|\n|[2](#a)〜30,000|"],
    [ja, "|予算|\n|---|\n|[2](https://example.com/abc)、3<br>万円|", "|予算（円）|\n|---|\n|[2](https://example.com/abc)〜30,000|"],
    [ja, "|予算|\n|---|\n|2 、3<br>万円|", "|予算（円）|\n|---|\n|2〜30,000|"],
    [ja, "|予算|\n|---|\n|2、&nbsp;3<br>万円|", "|予算（円）|\n|---|\n|2〜30,000|"],
    [ja, "|手順|\n|---|\n|十一、確認。<br>十二、三人で作業する。|", "|手順|\n|---|\n|十一、確認。<br>十二、12〜13人で作業する。|"],
    [en, "The grant covers 5 day students.", "The grant covers 5 days."],
    [en, "The grant covers 5 year 6 students.", "The grant covers 5 years for 6 students."],
    [en, "The wait is 1.0 hr.", "The wait is 1.0 minute."],
    [en, "The wait is 0.00000005 hr.", "The wait is 0.00000005 minute."],
    [en, "The wait is 0.5 hour.", "The wait is 0.5 minute."],
    [ja, "費用は2、3万<br>円です。", "費用は2円から3万円です。"],
    [ja, "対象は2、3<br>万人です。", "対象は2人から3万人です。"],
    [en, "It took 5 years 6 months.", "It took 5 days 6 months."],
    [ja, "料金は5円。対象年齢は5〜10。", "料金は5ドル。対象年齢は5〜10。"],
    [en, "Revenue: $2 million. Units: 2,000,000.", "Revenue: €2 million. Units: 2,000,000."],
    [en, "The trial lasts 5 hours. We use 5 boxes.", "The trial lasts 5 days. We use 5 cartons."],
    [ja, "所要時間は5分。件数は5です。", "所要時間は5秒。件数は5となります。"],
    [en, "The figure is 5 mg ± 2 mg.", "The figure is 5 kg ± 2 mg."],
    [en, "Losses were 2–3 million in euros.", "Losses were 2–3 million in dollars."],
    [en, "We need 5 mg and 5 hours.", "We need 5 kg and 5 hours."],
    [ja, "今月の収支は－2、3万円です。", "今月の収支は－2円から－3万円です。"],
    [ja, "所要時間－二、三分程度", "所要時間－三分程度"],
    [ja, "最大震度5、6万<br>人が避難。", "5万〜6万人が避難。"],
    [en, "Dose: 5 mg × 2 tablets.", "Dose: 5 kg × 2 tablets."],
    [ja, "最大震度5、6万世帯が停電。", "5万〜6万世帯が停電。"],
    [ja, "1、概要\n2、対象者\n\n## 費用\n\n2、3万円を見込む。", "1、概要\n2、対象者\n\n## 費用\n\n2円〜3万円を見込む。"],
    [ja, "参加費／2、3万円", "参加費／2円と3万円"],
    [en, "We paid 5<br>dollars.", "We paid €5."],
    [ja, "定員は5室です。", "定員は5席です。"],
    [ja, "> 一、二人で運ぶこと。\n> 二、手袋を着用すること。", "> 1. 一人か二人で運ぶこと。\n> 2. 手袋を着用すること。"],
    [en, "|time|\n|---|\n|5 SEC|", "|time|\n|---|\n|5 HR|"],
    [en, "The budget is 2<br>million<br>euros.", "The budget is 2 million dollars."],
  ];
  changed.forEach(([adapter, before, after]) => {
    it(`${before} / ${after}`, () => assert.deepEqual([isSame(adapter, before, after), isSame(adapter, after, before)], [false, false]));
  });

  const kept: readonly Pair[] = [
    [ja, "参加人数は12、30人です。", "参加人数は12人と30人です。"],
    [ja, "定員は十二、三十人です。", "定員は三十人です。"],
    [ja, "受付番号12、3人で参加。", "受付番号12。3人で参加。"],
    [ja, "11、概要\n12、3人で作業する。", "11、概要\n12. 3人で作業する。"],
    [ja, "十一、概要\n十二、三人で作業する。", "十一、概要\n十二. 三人で作業する。"],
    [ja, "新宿区西新宿2-8-12、3階です。", "新宿区西新宿2-8-12の3階です。"],
    [ja, "休館日は毎月12、3日です。", "休館日は毎月12日と3日です。"],
    [ja, "会場は12、3階。", "会場は12階と3階。"],
    [ja, "準備が整い次第2千世帯に配布します。", "準備が整い次第2000世帯に配布します。"],
    [ja, "長さは5kmです。", "長さは5キロです。"],
    [ja, "遅延は5msです。", "遅延は5ミリ秒です。"],
    [en, "hours: 2<br>minutes: 30", "2 hours and 30 minutes"],
    [en, "The distances are 5 km and 5 centimeters.", "The distances are 5 kilometers and 5 cm."],
    [en, "The doses are 5 mg and 5 micrograms.", "The doses are 5 milligrams and 5 µg."],
    [en, "It is 5 kb long.", "It is 5 kbp long."],
    [ja, "受付番号十二、三人で参加。", "受付番号：十二、三人で参加。"],
    [ja, "締切は4/12、3人が応募。", "締切は4/12。3人が応募。"],
    [ja, "12、3人が参加。", "**12**、3人が参加。"],
    [ja, "料金は1万2、3千円。", "1万2、3千円。"],
    [en, "Wait 5 min before taking 5 mg.", "Wait 5 minutes before taking a 5-mg dose."],
    [en, "Delay: 5 min. Dose: 5 mg.", "Delay: 5 minutes. Dose (mg): 5."],
    [en, "We paid 2<br>million dollars.", "We paid 2 <br /> million dollars."],
    [en, "We sold 2<br>million tickets: a record.", "We sold 2 million tickets, a record."],
    [en, "The delay is 5 min.", "The delay is 5 ｍｉｎ."],
    [ja, "例：2、3万円の予算。", "例：2万円から3万円の予算。"],
    [en, "The budget is 2<br>million<br>euros.", "The budget is 2 million euros."],
    [en, "Wait 5–10 min. Dose: 5.0 mg.", "Wait 5–10 minutes. Dose (mg): 5.0."],
    [en, "euros: 20<br>dollars: 30", "20 euros and 30 dollars"],
    [ja, "費用は1万2、3千円です。", "費用は1万2、3\n千円です。"],
    [ja, "費用は1万2、3千円です。", "費用は1\r\n万2、3千円です。"],
    [ja, "十二、三人で作業する。", "- [ ] **十二**、三人で作業する。"],
    [ja, "対象は2万 5000世帯です。", "対象は2万 5,000世帯です。"],
    [ja, "参加は十二、三人です。", "|人数|\n|---|\n|参加は十二、三人です。|"],
    [ja, "第2千葉ビルに5人。", "> 第2千葉ビルに5人。"],
    [ja, "参加者十二、三人。", "|人数|\n|---|\n|参加者十二、三人。|"],
    [ja, "> 会場：新宿第2千葉ビル", "|会場|\n|---|\n|新宿第2千葉ビル|"],
    [ja, "> 一、二人で運ぶこと。\n> 二、手袋を着用すること。", "> 1. 二人で運ぶこと。\n> 2. 手袋を着用すること。"],
    [en, "euros: 20<br>dollars: $30", "20 euros and $30"],
    [en, "hours: 2<br>minutes: **30**", "2 hours and **30** minutes"],
    [en, "hours: 5<br>USD 30", "5 hours<br>USD 30"],
    [en, "|time|\n|---|\n|5 MIN|", "|time|\n|---|\n|5 minutes|"],
    [en, "|time|\n|---|\n|5 Hrs|", "|time|\n|---|\n|5 hr|"],
    [ja, "所要時間／二、三分", "所要時間：二、三分"],
    [ja, "準備が整い次第2、3万円を振り込む。", "準備が整い次第、2、3万円を振り込む。"],
    [ja, "> 準備が整い次第2千世帯に配布する。", "> 準備が整い次第2000世帯に配布する。"],
    [ja, "2万 5000世帯が停電。", "2万 5000世帯停電。"],
    [ja, "対象は5世帯以上です。", "対象は5世\n帯以上です。"],
    [ja, "2、3万世帯が停電。", "2、3万世帯停電。"],
    [ja, "|番号・会場|\n|---|\n|2<br>万博記念公園|", "|番号・会場|\n|---|\n|2：万博記念公園|"],
    [ja, "対象は2<br>万世帯です。", "対象は2万世帯です。"],
    [ja, "費用は2<br>万ドルです。", "費用は20,000ドルです。"],
    [en, "|Rank and film|\n|---|\n|2<br>Million Dollar Baby|", "|Rank and film|\n|---|\n|2. Million Dollar Baby|"],
    [en, "We sold 2<br>Million tickets.", "We sold 2,000,000 tickets."],
    [en, "Weight (kg): max 5 min 2", "Weight: max 5 kg, min 2 kg"],
    [en, "hours = 2<br>minutes = 30", "2 hours and 30 minutes"],
    [en, "hours – 2<br>minutes – 30", "2 hours and 30 minutes"],
    [en, "|Duration|\n|---|\n|Hours<br>2<br>Minutes<br>30|", "|Duration|\n|---|\n|2 hours and 30 minutes|"],
    [en, "It takes 5 min 30 sec.", "It takes 5 minutes 30 seconds."],
    [en, "Weight (kg): max. 5 min. 2", "Weight: max. 5 kg, min. 2 kg"],
    [en, "Order quantity (kg): 5 min, 10 max.", "Order quantity: 5 kg min, 10 kg max."],
    [en, "|Order size (kg)|\n|---|\n|5 min.|", "|Order size (kg)|\n|---|\n|5 kg minimum|"],
    [en, "Minimum order (kg): 5 min.", "Minimum order: 5 kg."],
    [en, "Wait for a 5-minute interval. Dose: 5 mg.", "Wait for 5 minutes. Dose (mg): 5."],
    [en, "Wait for a 5-minute interval. Dose: 5 mg.", "Wait for 5 minutes. Dose (mg): 5 daily."],
    [ja, "容量は5GB、定員は5。", "容量（GB）は5、定員は5人。"],
    [ja, "容量は5GBです。定員は5です。", "容量（GB）は5です。定員は5人です。"],
    [en, "We enrolled 5 second-year students.", "We enrolled 5 students in their second year."],
    [en, "We enrolled 5 second graders.", "We enrolled 5 students in second grade."],
    [en, "We hired 5 second shift workers.", "We hired 5 people for the second shift."],
    [en, "The cohort includes 5 year 6 students.", "The cohort includes 5 students in year 6."],
    [en, "Give 5 second graders 5 seconds to answer.", "Give 5 seconds to 5 students in second grade."],
    [en, "Give 5 second graders 5 seconds to answer.", "Give 5 students in second grade 5 seconds to answer."],
    [en, "We hired 5 HR specialists.", "We hired 5 people as HR specialists."],
    [en, "The team has 5 HR managers.", "The team has 5 members who are HR managers."],
    [en, "We enrolled 5 day students.", "We enrolled 5 students who attend during the day."],
    [en, "We hired 5 HR/IT specialists.", "We hired 5 people as HR/IT specialists."],
    [en, "We hired 5 HR & payroll specialists.", "We hired 5 people as HR & payroll specialists."],
    [en, "Staffing: 5 HR, 3 IT.", "Staffing: 5 people in HR, 3 in IT."],
    [en, "We have 5 second- and third-grade students.", "We have 5 students in second and third grade."],
    [en, "We have 5 second/third grade students.", "We have 5 students in second/third grade."],
    [en, "In the vote, 10 ranked it first and 5 second.", "In the vote, 10 ranked it first and 5 people ranked it second."],
    [en, "We hired 5 ｓｅｃｏｎｄ shift workers.", "We hired 5 people for the second shift."],
    [ja, "十一、準備する。\n十二、三人で作業する。", "十一、準備する。\n<strong>十二</strong>、三人で作業する。"],
    [ja, "十一、準備する。\n十二、三人で作業する。", "十一、準備する。\n<b>十二</b>、三人で作業する。"],
    [ja, "|手順|\n|---|\n|十一、確認。<br>十二、三人で作業する。|", "|手順|\n|---|\n|十一、確認。<br>十二、作業は三人で行う。|"],
    [
      ja,
      "手順は次の通り。\n[十一](#s11)、準備する。\n[十二](#s12)、三人で作業する。",
      "手順は次の通り。\n[十一](#s11)、準備する。\n[十二](#s12)、作業は三人で行う。",
    ],
    [ja, "参加者は\n十二、三人です。", "参加者は十二、三人です。"],
    [ja, "参加者は十二、三人です。", "参加者は、十二、三人です。"],
    [ja, "参加者は十二、三人です。", "参加者は 十二、三人です。"],
    [ja, "参加者が十二、三人集まった。", "参加者（十二、三人）が集まった。"],
    [ja, "参加人数は十二、三人です。", "参加人数：十二、三人"],
    [ja, "参加人数は十二、三人です。", "|参加人数|\n|---|\n|十二、三人|"],
    [ja, "参加人数は十二、三人です。", "|参加人数|十二、三人|\n|---|---|"],
    [en, "The unit is rated 5 kVA.", "The unit is rated 5 kilovolt-amperes (kVA)."],
    [ja, "定格は5kVAです。", "定格は5キロボルトアンペアです。"],
    [en, "The unit is rated 5 kVA.", "The unit is rated 5 kilovolt amperes (kVA)."],
    [en, "The capacity is 5,000 mAh.", "The capacity is 5,000 milliamp hours (mAh)."],
    [en, "The capacity is 5,000 mAh.", "The capacity is 5,000 milliampere-hours (mAh)."],
    [ja, "電池容量は5000mAh。", "電池容量は5000ミリアンペア時。"],
    [ja, "電池容量は5000mAh。", "電池容量は5000mA·h。"],
    [ja, "電力量は5kWhです。", "電力量は5 kW · hです。"],
    [en, "Energy: 5 kWh.", "Energy: 5 kW × h (kWh)."],
    [en, "|Energy|Distance|\n|---|---|\n|5 kWh|5 km|", "|Distance (km)|Energy|\n|---|---|\n|5|5 kilowatt hours|"],
    [ja, "濃度は5mM。試料は5mL。", "試料（mL）は5、濃度は5mmol/L。"],
    [ja, "濃度は5mM。試料は5mL。", "濃度は5mmol/L。試料（mL）は5。"],
    [ja, "蓄電容量は5kWhです。", "蓄電容量は5キロワットアワー（kWh）です。"],
    [ja, "食塩水の濃度は5mMです。", "食塩水の濃度は5mmol/Lです。"],
    [ja, "濃度は10μMです。", "濃度は10µmol/Lです。"],
    [ja, "電力量は5kW·h、重さは5kgです。", "重さは5kg、電力量は5kWhです。"],
    [ja, "電力量は5kWh（kWh）、重さは5kgです。", "重さは5kg、電力量は5 kW · h（kWh）です。"],
    [ja, "血圧は120ミリメートル水銀柱です。", "血圧は120mmHgです。"],
    [ja, "電池容量は5000mAh。", "電池容量は5000mA・h。"],
    [ja, "消費電力量は5kWh。", "消費電力量は5 kW h。"],
    [ja, "収縮期血圧は120 mmHg。", "収縮期血圧は120 mm Hgです。"],
    [en, "Pressure was 120 mmHg.", "Pressure was 120 millimeters of mercury (mmHg)."],
    [en, "The battery stores 5 kWh.", "The battery stores 5 kW·h (kWh)."],
    [ja, "- 発送時期\n\n  一、二日で発送します。", "- 発送時期\n\n  発送まで一、二日かかります。"],
    [ja, "受付番号：2、3人で参加。", "受付番号：2。3人で参加。"],
    [ja, "受付番号：二、三人で参加。", "受付番号：二。三人で参加。"],
    [ja, "午前：十一、二人\n午後：十二、三人", "|時間帯|参加人数|\n|---|---|\n|午前|十一、二人|\n|午後|十二、三人|"],
    [ja, "五、手袋を着用すること。\n十二、三人一組で作業すること。", "五、手袋を着用すること。\n十二、作業は三人一組で行うこと。"],
    [en, "We used 5 kWh.", "We used 5 kilowatt-hours (kWh)."],
    [en, "We registered 5 children's teams.", "We registered 5 teams of children."],
    [en, "We registered 5 students’ families.", "We registered 5 families of students."],
    [en, "We reserved 5 members-only seats.", "We reserved 5 seats for members only."],
    [en, "We created 5 members-only groups.", "We created 5 groups for members only."],
    [en, "We hired 5 Hr specialists.", "We hired 5 people as Hr specialists."],
    [ja, "|順位・要因|\n|---|\n|2<br>円・ドル相場の変動|", "|順位・要因|\n|---|\n|2位<br>円・ドル相場の変動|"],
    [ja, "|順位・要因|\n|---|\n|2<br>人・組織の課題|", "|順位・要因|\n|---|\n|2位<br>人・組織の課題|"],
    [ja, "|順位・理由|\n|---|\n|2<br>万人受けする味|", "|順位・理由|\n|---|\n|2位<br>万人受けする味|"],
    [ja, "|順位・理由|\n|---|\n|2<br>万人が認める味|", "|順位・理由|\n|---|\n|2：万人が認める味|"],
    [ja, "ナンバー2、3人で参加。", "ナンバー2。3人で参加。"],
    [ja, "No.2、3人で参加。", "No.2。3人で参加。"],
    [ja, "№2、3人で参加。", "№2。3人で参加。"],
    [ja, "西新宿1-2、3階です。", "西新宿1-2の3階です。"],
    [ja, "|順位・要因|\n|---|\n|2<br>円安の影響|", "|順位・要因|\n|---|\n|2位<br>円安の影響|"],
    [ja, "|順位・要因|\n|---|\n|2<br>人手不足|", "|順位・要因|\n|---|\n|2位<br>人手不足|"],
    [ja, "|順位・要因|\n|---|\n|2<br>人件費の上昇|", "|順位・要因|\n|---|\n|2位<br>人件費の上昇|"],
    [ja, "|順位・要因|\n|---|\n|2<br>人が足りない|", "|順位・要因|\n|---|\n|2位<br>人が足りない|"],
    [ja, "対象は25,000<br>人以上です。", "対象は25,000人以上です。"],
    [en, "|Rank|\n|---|\n|2<br>Seats are scarce|", "|Rank|\n|---|\n|No. 2: Seats are scarce|"],
    [en, "The battery stores 5 kWh.", "The battery stores 5 kilowatt hours (kWh)."],
    [ja, "試験範囲は第二、三章です。", "試験範囲は第二〜三章です。"],
    [ja, "第2、3週に実施。", "第2〜3週に実施。"],
    [ja, "|売上|\n|---|\n|売上は2<br>億円です。|", "|売上|\n|---|\n|売上は、2<br>億円です。|"],
    [ja, "|予算|\n|---|\n|予算は2万<br>円です。|", "|予算|\n|---|\n|予算は、2万<br>円です。|"],
    [en, "The bit rate is 128 kbps.", "The bit rate is 128 kb/s."],
    [ja, "速度は100Mbpsです。", "速度は100Mb/sです。"],
    [ja, "通信速度は100Mbpsです。", "通信速度は100Mb／秒です。"],
    [ja, "十一、概要\n十二、三人で作業する。", "十一、概要\n十二、作業は三人で行う。"],
    [en, "We enrolled 5 MS students.", "We enrolled 5 students in the MS program."],
    [en, "Take a 5-second pause.", "Pause for 5 seconds."],
    [en, "Weight (kg): 5 per bag. Volume: 5 mL per vial.", "Weight: 5 kg per bag. Volume (mL): 5 per vial."],
    [en, "|Duration|\n|---|\n|2–5<br>minutes|", "|Duration (minutes)|\n|---|\n|2–5|"],
    [ja, "|所要時間|\n|---|\n|2〜5<br>分|", "|所要時間（分）|\n|---|\n|2〜5|"],
    [ja, "|容量|人数|\n|---|---|\n|5GB|5|", "|容量（GB）|人数|\n|---|---|\n|5|5人|"],
    [ja, "今月の収支は－2、3万円です。", "今月の収支はマイナス2、3万円です。"],
    [ja, "所要時間－二、三分程度", "所要時間：二、三分程度"],
    [ja, "|順位・商品|\n|---|\n|2<br>万年筆|", "|順位・商品|\n|---|\n|2：万年筆|"],
    [ja, "|番号・内容|\n|---|\n|2<br>万一の場合の連絡先|", "|番号・内容|\n|---|\n|2：万一の場合の連絡先|"],
    [ja, "|番号・内容|\n|---|\n|2<br>万が一の連絡先|", "|番号・内容|\n|---|\n|2：万が一の連絡先|"],
    [ja, "|来場者数|\n|---|\n|2<br>万人（見込み）|", "|来場者数（見込み）|\n|---|\n|2<br>万人|"],
    [ja, "|期間|\n|---|\n|2〜3<br>日以内に届く|", "|期間（以内に届く）|\n|---|\n|2〜3<br>日|"],
    [ja, "|人数|\n|---|\n|2万<br>人程度|", "|人数（程度）|\n|---|\n|2万<br>人|"],
    [en, "|Time|\n|---|\n|2 to 3<br>days after payment|", "|Time after payment|\n|---|\n|2 to 3<br>days|"],
    [en, "In 2025 we sold 2<br>million tickets.", "We sold 2<br>million tickets in 2025."],
    [en, "1. Revenue: $2<br>million", "- Revenue: $2<br>million"],
    [ja, "2025年の売上は2<br>億円です。", "売上は2<br>億円です（2025年）。"],
    [ja, "予算は一律2<br>万円。", "予算は2<br>万円（一律）。"],
    [en, "Delivery takes 2 to\n3<br>days.", "Delivery takes 2 to 3<br>days."],
    [en, "> Delivery takes 2 to\r\n> 3<br>days.", "Delivery takes 2 to 3<br>days."],
    [en, "Delivery takes between 2 and\n3<br>days.", "Delivery takes between 2 and 3<br>days."],
    [en, "The estimated cost is $2 to\n$3<br>million.", "The estimated cost is $2 to $3<br>million."],
    [ja, "参加費は2〜\n3<br>万円。", "参加費は2〜3<br>万円。"],
    [ja, "|納期|\n|---|\n|2~3<br>日|", "|納期（日）|\n|---|\n|2~3|"],
    [ja, "|価格|\n|---|\n|2~3<br>万円|", "|価格|\n|---|\n|2〜3<br>万円|"],
    [en, "|Year – users|\n|---|\n|2025 – 2<br>million|", "|Year – users|\n|---|\n|2025: 2<br>million|"],
    [ja, "売上高（円）\n\n2025 – 2<br>億円", "売上高（円）\n\n2025：2<br>億円"],
    [en, "Funding ranges from $2 million to $3<br>million.", "Funding ranges from $2 million up to $3<br>million."],
    [en, "The budget is about $2 to $3<br>million.", "The budget is about $2 to about $3<br>million."],
    [ja, "予算は2〜3<br>億円。", "予算は2〜約3<br>億円。"],
    [en, "The budget is $2 to $3<br>million.", "The budget is $2 to $3<br>\nmillion."],
    [en, "> The budget is $2 to $3<br>million.", "> The budget is $2 to $3<br>\r\n> million."],
    [ja, "🧾 売上は2<br>億円です。", "🧾 売上は2<br>\r\n億円です。"],
    [en, "|Revenue|\n|---|\n|$2–$3<br>million|", "|Revenue|\n|---|\n|$2–$3<br>&nbsp;million|"],
    [ja, "|予算|\n|---|\n|2万5千〜3万5千<br>円|", "|予算（円）|\n|---|\n|2万5千〜3万5千|"],
    [ja, "|予算|\n|---|\n|2万5千<br>円|", "|予算（円）|\n|---|\n|25,000|"],
    [ja, "|対象|\n|---|\n|2万5千<br>人|", "|対象（人）|\n|---|\n|2万5千|"],
    [ja, "|停電|\n|---|\n|2万 5000世帯|", "|停電（世帯）|\n|---|\n|2万 5000|"],
    [ja, "対象は2万 5000世帯です。", "対象世帯は2万 5000です。"],
    [ja, "|予算|\n|---|\n|2万 5,000<br>円|", "|予算（円）|\n|---|\n|2万 5,000|"],
    [ja, "|停電|\n|---|\n|1万2、3千世帯|", "|停電（世帯）|\n|---|\n|1万2、3千|"],
    [ja, "対象は1万2、3千世帯です。", "対象世帯は1万2、3千です。"],
    [ja, "停電は1万2、3千世帯です。", "停電は1万\n2、3千世帯です。"],
    [ja, "対象世帯は1万2、3千です。", "対象世帯は1万\r\n2、3千です。"],
    [ja, "対象世帯は1万2、3千です。", "対象世帯は1万 2、3千です。"],
    [ja, "症例1万2、3千件を分析した。", "症例を1万2、3千件分析した。"],
    [ja, "月間PV 1万2、3千。", "月間PVは1万2、3千。"],
    [ja, "対象は1万2、3千世帯です。", "対象は1万\u30002、3千世帯です。"],
    [ja, "対象は1万2、3千世帯です。", "対象は1万\t2、3千世帯です。"],
    [ja, "対象は1万2、3人。", "対象（人）は1万2、3。"],
    [en, "|Duration|\n|---|\n|5<br>minutes|", "Take a 5 minute break."],
    [en, "|Trial|\n|---|\n|5<br>days|", "We offer a 5 day trial."],
    [ja, "|契約期間|\n|---|\n|2<br>ヶ月|", "契約期間は2か月です。"],
    [ja, "|契約期間|\n|---|\n|2<br>か月|", "契約期間は2箇月です。"],
    [ja, "|契約期間|\n|---|\n|2<br>年|", "契約期間は2年間です。"],
    [ja, "|契約期間|\n|---|\n|2<br>ヵ年|", "契約期間は2年です。"],
    [ja, "|会場|\n|---|\n|5<br>箇所|", "会場は5か所です。"],
    [ja, "|重さ|\n|---|\n|5<br>キロ|", "重さは5kgです。"],
    [ja, "|距離|\n|---|\n|5<br>km|", "距離は5キロです。"],
    [ja, "|保証|納期|\n|---|---|\n|3<br>年|3<br>日|", "|保証|納期（日）|\n|---|---|\n|3年間|3|"],
    [en, "|Break|Trial|\n|---|---|\n|5<br>minutes|5<br>days|", "|Break|Trial (days)|\n|---|---|\n|5 minute break|5|"],
    [ja, "|走行距離|価格|\n|---|---|\n|5万<br>キロ|5万<br>円|", "|走行距離|価格（円）|\n|---|---|\n|5万km|5万|"],
    [ja, "宿泊は延べ2万人泊です。", "宿泊は延べ2万人・泊です。"],
    [ja, "利用は1人年2回までです。", "利用は1人、年2回までです。"],
    [ja, "参加は1人年1回です。", "参加は1人年に1回です。"],
    [ja, "当日は5人泊まります。", "当日は5人が泊まります。"],
    [ja, "|定員|\n|---|\n|5<br>人|\n\n当日は5人泊まります。", "|定員|\n|---|\n|5人|\n\n当日は5人が泊まります。"],
    [ja, "開発には5人日以上が必要です。", "開発には少なくとも5人日が必要です。"],
    [ja, "宿泊は延べ2万人泊です。", "宿泊は延べ二万人泊です。"],
    [ja, "工数は2〜5人日です。", "工数は二〜五人日です。"],
    [ja, "|人員|工数|\n|---|---|\n|2<br>人|2〜5人日|", "|人員|工数|\n|---|---|\n|2<br>人|2人日〜5人日|"],
    [ja, "定員は2<br>人。工数は二〜五人日です。", "定員は2<br>人。工数は二人日〜五人日です。"],
    [ja, "定員は5<br>人。5人日本代表に入りました。", "定員は5<br>人。日本代表に5人入りました。"],
    [en, "|Order (kg)|Delivery|\n|---|---|\n|5 min, 10 max|5<br>days|", "|Order|Delivery|\n|---|---|\n|5 kg min, 10 kg max|5<br>days|"],
    [en, "Order size (kg): 5 min. Delivery: 5<br>days.", "Order size: 5 kg minimum. Delivery: 5<br>days."],
    [ja, "|人員|工数|案件数|\n|---|---|---|\n|2<br>人|2〜5人日|3件|", "人員は2人。工数は2〜5人日で3件。"],
    [
      en,
      "|Order (kg)|Sample|Delivery|\n|---|---|---|\n|5 min, 10 max|5 kg|5<br>days|",
      "|Order|Sample|Delivery|\n|---|---|---|\n|5 kg min, 10 kg max|5 kg|5<br>days|",
    ],
    [en, "|Stay (days)|Fee|\n|---|---|\n|5 min, 10 max|5<br>dollars|", "|Stay|Fee|\n|---|---|\n|5 days min, 10 days max|5<br>dollars|"],
    [en, "|Stay (days)|Notice|\n|---|---|\n|5 min|5<br>days|", "|Stay|Notice|\n|---|---|\n|5 days min|5<br>days|"],
    [en, "Give 5 students of second grade 5<br> seconds.", "Give 5 second graders 5 seconds."],
    [ja, "|重さ|時間|\n|---|---|\n|5キロ|5<br>分|", "|重さ|時間|\n|---|---|\n|5kg|5分|"],
    [ja, "|容量|価格|\n|---|---|\n|3<br>GB|3<br>円|", "|容量|価格（円）|\n|---|---|\n|3ギガバイト|3|"],
    [en, "|Share|\n|---|\n|5<br>percent|", "It takes a 5 per cent share."],
    [en, "|SALES|\n|---|\n|2 TO 3<br>MILLION|", "|SALES|\n|---|\n|2 to 3<br>million|"],
    [en, "|SALES|\n|---|\n|BETWEEN 2 AND 3<br>MILLION|", "|SALES|\n|---|\n|Between 2 and 3<br>million|"],
    [en, "- Founded in 2025\n- 2<br>million users", "* Founded in 2025\n* 2<br>million users"],
    [ja, "- 受付番号 12\n- 2<br>万円", "* 受付番号 12\n* 2<br>万円"],
    [en, "|Revenue|\n|---|\n|Q2 – $3<br>million|", "|Revenue|\n|---|\n|Q2: $3<br>million|"],
    [en, "|Funding|\n|---|\n|$2M–$3<br>million|", "|Funding|\n|---|\n|$2 million–$3<br>million|"],
    [en, "|Time|\n|---|\n|2–3<br>hrs per day|", "|Time per day|\n|---|\n|2–3<br>hours|"],
    [ja, "|時間|\n|---|\n|2〜3<br>分程度|", "|時間（目安）|\n|---|\n|2〜3<br>分間|"],
    [ja, "|納期|\n|---|\n|通常、2〜3<br>日で届きます|", "|納期|\n|---|\n|通常、2〜3<br>日|"],
    [en, "Delay: 5 min. Dose: 5 mg.", "Delay: 5 mins. Dose (mg): 5."],
    [ja, "最大震度5、6<br>人が負傷。", "最大震度5。6人が負傷。"],
    [ja, "1、概要\n2、3<br>人で作業。", "1、概要\n2、作業は3人で。"],
    [ja, "最大震度5、6万世帯が停電。", "最大震度5。6万世帯が停電。"],
    [ja, "1、概要\n2、3万世帯が停電。", "1、概要\n**2**、3万世帯が停電。"],
    [ja, "1、2万世帯が停電。\n2、3万世帯が断水。\n3、復旧の見込み。", "1、停電は2万世帯。\n2、断水は3万世帯。\n3、復旧の見込み。"],
    [ja, "1、概要\n2、対象者\n\n## 費用\n\n2、3万円を見込む。", "1、概要\n2、対象者\n\n## 費用\n\n2万円〜3万円を見込む。"],
    [en, "Weight (kg): max 5 min – 2", "Weight: max 5 kg, min – 2 kg"],
    [en, "|Weight (kg)|\n|---|\n|max. 5<br>min. 2|", "|Weight|\n|---|\n|max. 5 kg<br>min. 2 kg|"],
    [ja, "1、概要\n2、3万世帯が停電。\n3、復旧状況", "1、概要\n2、停電は3万世帯。\n3、復旧状況"],
    [ja, "|項目|\n|---|\n|1、概要|\n|2、3万世帯が停電。|", "|項目|\n|---|\n|1、概要|\n|2、停電は3万世帯。|"],
    [ja, "参加費／2、3万円", "参加費：2万円〜3万円"],
    [ja, "世帯数 2<br>人数 5", "2世帯、5人"],
    [ja, "世帯数 2 人数 5", "2世帯、5人"],
    [ja, "料金は500<br>円です。", "料金は¥500です。"],
    [en, "We paid 5<br>dollars.", "We paid $5."],
    [en, "The rate is 5<br>percent.", "The rate is 5%."],
    [ja, "第十一、手袋を着用すること。\n第十二、三人一組で作業すること。", "11. 手袋を着用すること。\n12. 三人一組で作業すること。"],
    [ja, "|手順|\n|---|\n|十一、手袋を着用する。|\n|十二、三人一組で作業する。|", "|手順|\n|---|\n|十一. 手袋を着用する。|\n|十二. 三人一組で作業する。|"],
  ];
  kept.forEach(([adapter, before, after]) => {
    it(`${before} = ${after}`, () => assert.deepEqual([isSame(adapter, before, after), isSame(adapter, after, before)], [true, true]));
  });

  it("counts a time alike in both languages", () => {
    const isOk = (one: string, other: string): boolean =>
      outcomeOf({ path: "a.md", extraction: factsOf(ja, one) }, { path: "b.md", extraction: factsOf(en, other) }).ok;
    assert.equal(isOk("所要時間は5分です。", "It takes 5 min."), true);
    assert.equal(isOk("所要時間は5時間です。", "It takes 5 hours."), true);
    assert.equal(isOk("所要時間は5分です。", "It takes 5 hr."), false);
  });

  it("takes every unit in words for its symbol, and for no other", () => {
    [ja, en].forEach((adapter) => {
      const units = adapter.lexicons["unit-name"] ?? [];
      assert.notEqual(units.length, 0);
      assert.deepEqual(
        units.filter((entry) => !isUnitOfItsSymbol(adapter, entry.pattern, entry.group ?? "")),
        [],
      );
    });
  });

  it("tells units of close names apart", () => {
    const counted = (adapter: LanguageAdapter, text: string): string | undefined =>
      factsOf(adapter, text).atoms.find((atom) => atom.kind === "number")?.counted;
    assert.deepEqual(
      ["milligrams", "micrograms", "milliseconds", "microseconds", "kilobytes", "kibibytes"].map((unit) => counted(en, `It is 5 ${unit}.`)),
      ["mg", "μg", "ms", "μs", "kb", "kib"],
    );
    assert.deepEqual(
      ["ミリグラム", "マイクログラム", "ミリ秒", "マイクロ秒", "キロバイト", "キビバイト"].map((unit) => counted(ja, `値は5${unit}です。`)),
      ["mg", "μg", "ms", "μs", "kb", "kib"],
    );
  });

  it("shows a unit it only knows from a word list, where nothing stands between", () => {
    assert.deepEqual(numbersOf(ja, "容量は25000MBです。"), ["25000 |25000MB"]);
    assert.deepEqual(numbersOf(ja, "対象は5世帯です。"), ["5 |5世帯"]);
    assert.deepEqual(numbersOf(en, "The dose is **5** mg."), ["5 |5"]);
  });

  it("shows a unit in half-width kana whole", () => {
    assert.deepEqual(
      factsOf(ja, "容量は5ｷﾞｶﾞﾊﾞｲﾄです。").atoms.map((atom) => atom.text),
      ["5ｷﾞｶﾞﾊﾞｲﾄ"],
    );
  });

  it("says in the JSON which unit a word list knows, also where markup parts it from the number", () => {
    const units = factsOf(en, "Use **5** mg and **5** kg.").atoms.map((atom) => atomJson(atom)["unit"]);
    assert.deepEqual(units, ["mg", "kg"]);
    const unsure = factsOf(en, "Give **5** second graders **5** sec to answer.").atoms.map((atom) => atomJson(atom)["unit"]);
    assert.deepEqual(unsure, [undefined, "sec"]);
    assert.equal(
      factsOf(ja, "費用は5円です。").atoms.some((atom) => "unit" in atomJson(atom)),
      false,
    );
  });

  it("counts a number stated with another unit as not stated", () => {
    const isStated = (one: string, other: string): boolean =>
      outcomeOf({ path: "a.md", extraction: factsOf(ja, one) }, { path: "b.md", extraction: factsOf(ja, other) }, undefined, "distinct").ok;
    assert.equal(isStated("容量は25000MBです。", "容量は25000GBです。"), false);
    assert.equal(isStated("容量は25000MBです。上限も25000MBです。", "容量は25000MBです。"), true);
    assert.equal(isStated("容量は25000MBです。上限も25000MBです。", "容量は25000です。"), true);
    assert.equal(isStated("料金は¥500です。返金も¥500です。", "料金は500円です。"), true);
    assert.equal(isStated("料金は¥500です。返金も¥500です。", "料金は500ドルです。"), false);
    assert.equal(isStated("容量は5kWh。上限も5kWh。", "容量は5kW·h。"), true);
    assert.equal(isStated("容量は5kWh。上限も5kWh。", "容量は5キロワットアワー。"), true);
    assert.equal(isStated("電力は5キロワットです。", "電力は5キロワット時です。"), false);
    const [rated, changed] = ["定格は5kWです。最大は5キロワットです。", "定格は5kWです。最大は5キロワット時です。"];
    assert.equal(isStated(rated, changed), false);
    assert.equal(isStated(changed, rated), false);
    assert.equal(isStated("容量は5kW·h。上限も5kW·h。", "容量は5kWh。"), true);
    assert.equal(isStated("|量|\n|---|\n|5mmol|\n|5mmol|", "|量|\n|---|\n|5mmHg|"), false);
    const [fee, fees] = ["|料金|\n|---|\n|2万5千<br>円|", "|料金（円）|\n|---|\n|25,000|"];
    assert.equal(isStated(`${fee}\n|2万5千<br>円|`, fees), true);
    assert.equal(isStated(fee, `${fees}\n|25,000|`), true);
    assert.equal(isStated(`${fee}\n|2万5千<br>円|`, "|料金|\n|---|\n|2万5千<br>人|"), false);
    const [terms, term] = ["|期間|\n|---|\n|5<br>年|\n|5<br>年|", "期間は5年間です。"];
    assert.equal(isStated(terms, term), true);
    assert.equal(isStated(term, terms), true);
    assert.equal(isStated(terms, "期間は5か月です。"), false);
    assert.equal(isStated("|目安|\n|---|\n|2万5千<br>時間|", "|目安|\n|---|\n|2万5千キロ|"), false);
    assert.equal(isStated("|宿泊実績|\n|---|\n|2万<br>人|", "|宿泊実績|\n|---|\n|2万人泊|"), false);
    assert.equal(isStated("|目安|\n|---|\n|2万5千<br>キロ|", "|目安|\n|---|\n|2万5千時間|"), false);
  });

  it("takes a repeated abbreviation for the duration the other document states", () => {
    const isStated = (one: string, other: string): boolean =>
      outcomeOf({ path: "a.md", extraction: factsOf(en, one) }, { path: "b.md", extraction: factsOf(en, other) }, undefined, "distinct").ok;
    assert.equal(isStated("We followed 5 people for 5 years.", "We followed 5 people for 5 yrs. Follow-up lasted 5 yrs."), true);
    assert.equal(isStated("Take 5 mg daily for 5 days.", "Take 5 mg daily for 5 d. Stop after 5 d."), true);
    const repeated = "We surveyed 5 students in second grade. The sample comprised 5 students.";
    assert.equal(isStated("We surveyed 5 second graders.", repeated), true);
    assert.equal(isStated(repeated, "We surveyed 5 second graders."), true);
    assert.equal(isStated("Take 5 mg daily for 5 days.", "Take 5 mg daily for 5 wk. Stop after 5 wk."), false);
    const rows = "|Time|\n|---|\n|5<br>minutes|\n|5<br>minutes|";
    assert.equal(isStated(rows, "|Time (minutes)|\n|---|\n|5|"), true);
    assert.equal(isStated(rows, "|Time (minutes)|\n|---|\n|6|"), false);
    assert.equal(isStated(rows, "Take a 5 minute break."), true);
    assert.equal(isStated("Take a 5 minute break.", rows), true);
    assert.equal(isStated(rows, "Take a 5 day break."), false);
  });

  it("reports the fact that changed, and pairs the others by what they count", () => {
    const reportOf = (adapter: LanguageAdapter, one: string, other: string): readonly (readonly string[])[] => {
      const { dropped, added, reformed } = outcomeOf(
        { path: "a.md", extraction: factsOf(adapter, one) },
        { path: "b.md", extraction: factsOf(adapter, other) },
      );
      return [dropped.map((atom) => atom.text), added.map((atom) => atom.text), reformed.map(({ before, after }) => `${before.text} ${after.text}`)];
    };
    assert.deepEqual(reportOf(en, "We need 5 mg and 5 kg.", "We need 5 kg."), [["5 mg"], [], []]);
    const [distance, energy] = ["Distance: 5 km.", "Energy: 5 kilowatt hours (kWh)."];
    [`${distance} ${energy}`, `${energy} ${distance}`].forEach((report) => {
      const [dropped, added] = reportOf(en, "Energy: 5 kWh.", report);
      assert.deepEqual([dropped, added], [[], ["5 km"]]);
      assert.deepEqual(reportOf(en, report, "Energy: 5 kWh.").slice(0, 2), [["5 km"], []]);
    });
    assert.deepEqual(reportOf(en, "We need 5 boxes and 5 kg.", "We need 5 kg."), [["5"], [], []]);
    assert.deepEqual(reportOf(en, "We need 5 kg.", "We need 5 mg and 5 kg."), [[], ["5 mg"], []]);
    assert.deepEqual(reportOf(ja, "容量は5GBと5MBです。", "容量は5MBです。"), [["5GB"], [], []]);
    assert.deepEqual(reportOf(en, "We need 5 mg and 5 kg.", "We need 5.0 kg and 5.0 mg."), [[], [], ["5 mg 5.0 mg", "5 kg 5.0 kg"]]);
    // The text of 5 hours is its number.
    assert.deepEqual(reportOf(en, "We need 5 mg and 5 hours.", "We need 5 hr and 5 mg."), [[], [], ["5 5 hr"]]);
  });
});
