import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { placeUnitSwapsIn } from "../packages/chaff/src/place-unit-swap.ts";

// name-variant: a place's name written once with its unit word (市, 地区) swapped for another of its kind. Every text here
// is self-written.

const UNITS = [
  { pattern: "市", group: "municipality" },
  { pattern: "町", group: "municipality" },
  { pattern: "村", group: "municipality" },
  { pattern: "地区", group: "area" },
  { pattern: "地域", group: "area" },
];

const swaps = (text: string): string[] => placeUnitSwapsIn(text, UNITS).map(({ surface, usual }) => `${surface} / ${usual}`);

describe("name-variant: a place's unit word swapped", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("points at the town written once beside the city written twice, with the same name around it", () => {
    const text = "みずほ野町水道局\n\nご相談は、みずほ野市水道局 料金課まで。このお知らせは、みずほ野市水道局が作成しています。";
    assert.deepEqual(swaps(text), ["みずほ野町水道局 / みずほ野市水道局"]);
  });

  it("points at the area word swapped inside a longer run, and reads the name from its kana", () => {
    const text = "会場：ひばり台地区センター\n\n参加費は、当日ひばり台地域センターの受付で。ひばり台地区センターへは徒歩3分です。";
    assert.deepEqual(swaps(text), ["ひばり台地域センター / ひばり台地区センター"]);
  });

  it("leaves both forms written once, or the variant written twice", () => {
    assert.deepEqual(swaps("みずほ野市水道局と、みずほ野町水道局。"), []);
    assert.deepEqual(swaps("みずほ野市水道局、みずほ野市水道局、みずほ野町水道局、みずほ野町水道局。"), []);
  });

  it("leaves a name with nothing after the unit word, a head without kana, and a head that ends in a particle", () => {
    assert.deepEqual(swaps("みずほ野市に住む。みずほ野市で働く。みずほ野町に行く。"), []);
    assert.deepEqual(swaps("大和市水道局、大和市水道局、大和町水道局。"), []);
    assert.deepEqual(swaps("すべての市民が、すべての市民と、すべての町民に。"), []);
  });

  it("leaves two words of other kinds (市 and 地区)", () => {
    assert.deepEqual(swaps("ひばり台市センター、ひばり台市センター、ひばり台地区センター。"), []);
  });

  it("reports it through the rule", () => {
    const source =
      "# 水道料金のお知らせ\n\nみずほ野町水道局\n\nご相談は、みずほ野市水道局 料金課までご連絡ください。\n\nこのお知らせは、みずほ野市水道局が作成しています。\n";
    assert.deepEqual(namedRuleRun("name-variant", source, ja).findings, [
      "「みずほ野町水道局」は、ほかの所で何度も書いた「みずほ野市水道局」と、市町村や地区を言う語だけが違います",
    ]);
  });
});
