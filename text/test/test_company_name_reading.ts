import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { baseStartOf, isKanjiReadingSlip, type SpanReading } from "../packages/chaff/src/company-name-reading.ts";
import type { CompanyMention } from "../packages/chaff/src/company-names.ts";

// 会社の名前の、同じ読みの漢字一字違い（isKanjiReadingSlip）。例はすべて自作。

const READINGS: Readonly<Record<string, string>> = { 電機: "デンキ", 電器: "デンキ", 電気: "デンキ", 電子: "デンシ", 精機: "セイキ", 精器: "セイキ" };

/** source の上の範囲の字を、表の読みで読む。表に無い字は読めない。 */
const readerOf =
  (source: string): SpanReading =>
  (start, end) =>
    READINGS[source.slice(start, end)];

const mention = (source: string, surface: string, base: string, position: "before" | "after"): CompanyMention => ({
  surface,
  base,
  form: "株式会社",
  position,
  offset: source.indexOf(surface),
});

describe("isKanjiReadingSlip: 同じ読みの漢字一字違い", () => {
  const source = "株式会社こもれび電機 株式会社こもれび電器 株式会社こもれび電子 こもれび精機株式会社 こもれび精器株式会社 株式会社日本電機 株式会社日本電気";
  const at = (surface: string, position: "before" | "after" = "before"): CompanyMention => {
    const base = surface.replace("株式会社", "");
    return mention(source, surface, base, position);
  };

  it("同じ読みの字の一字違いを読む", () => {
    assert.equal(isKanjiReadingSlip(at("株式会社こもれび電機"), at("株式会社こもれび電器"), readerOf(source)), true);
    assert.equal(isKanjiReadingSlip(at("こもれび精機株式会社", "after"), at("こもれび精器株式会社", "after"), readerOf(source)), true);
  });

  it("読みの違う字、漢字だけの名前、読めない語、同じ名前は読まない", () => {
    assert.equal(isKanjiReadingSlip(at("株式会社こもれび電機"), at("株式会社こもれび電子"), readerOf(source)), false);
    assert.equal(isKanjiReadingSlip(at("株式会社日本電機"), at("株式会社日本電気"), readerOf(source)), false);
    assert.equal(
      isKanjiReadingSlip(at("株式会社こもれび電機"), at("株式会社こもれび電器"), () => undefined),
      false,
    );
    assert.equal(isKanjiReadingSlip(at("株式会社こもれび電機"), at("株式会社こもれび電機"), readerOf(source)), false);
  });

  it("字数の違う名前、二字以上の違い、かなの違いは読まない", () => {
    const other = "株式会社こもれび電機 株式会社こもれび電機店 株式会社こもれぴ電機 株式会社こまれび電器";
    const of = (surface: string): CompanyMention => mention(other, surface, surface.replace("株式会社", ""), "before");
    assert.equal(isKanjiReadingSlip(of("株式会社こもれび電機"), of("株式会社こもれび電機店"), readerOf(other)), false);
    assert.equal(isKanjiReadingSlip(of("株式会社こもれび電機"), of("株式会社こもれぴ電機"), readerOf(other)), false);
    assert.equal(isKanjiReadingSlip(of("株式会社こもれび電機"), of("株式会社こまれび電器"), readerOf(other)), false);
  });

  it("名前の部分の始まり（形の語が前なら形の語の後ろ、後ろなら頭）", () => {
    assert.equal(baseStartOf(at("株式会社こもれび電機")), source.indexOf("こもれび電機"));
    assert.equal(baseStartOf(at("こもれび精機株式会社", "after")), source.indexOf("こもれび精機"));
  });
});
