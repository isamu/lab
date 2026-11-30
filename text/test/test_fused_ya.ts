import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { firedRules } from "./rule-run.ts";
import { readFusedYa } from "../packages/lang-ja/src/fused-ya.ts";
import type { Morpheme } from "../packages/lang-ja/src/counter-tsu.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 辞書が一語の名詞（学び舎）と読む「学びや」を、並びの前では「学び」と並立の「や」に直す。例文は自作。

const morpheme = (surface: string, pos: string, detail1 = "一般", form?: string): Morpheme => ({
  surface_form: surface,
  pos,
  pos_detail_1: detail1,
  pos_detail_2: "*",
  basic_form: surface,
  ...(form === undefined ? {} : { conjugated_form: form }),
});

const VOCABULARY = new Set(["学びや"]);

const MANABIYA: Morpheme = { ...morpheme("学びや", "名詞"), reading: "マナビヤ" };

const shape = (morphemes: readonly Morpheme[]): string[] => morphemes.map((item) => `${item.surface_form}/${item.pos},${item.pos_detail_1}`);

const doubledJoshi = (source: string): number => firedRules(ja, source).filter((id) => id === "no-doubled-joshi").length;

describe("readFusedYa", () => {
  it("splits the noun before a noun or a continuative verb into the stem and the coordinating や", () => {
    const beforeNoun = readFusedYa([MANABIYA, morpheme("成長", "名詞", "サ変接続")], VOCABULARY);
    assert.deepEqual(shape(beforeNoun), ["学び/名詞,一般", "や/助詞,並立助詞", "成長/名詞,サ変接続"]);
    assert.equal(beforeNoun[0]?.reading, "マナビ");
    const beforeVerb = readFusedYa([MANABIYA, morpheme("気づき", "動詞", "自立", "連用形")], VOCABULARY);
    assert.deepEqual(shape(beforeVerb), ["学び/名詞,一般", "や/助詞,並立助詞", "気づき/動詞,自立"]);
  });

  it("leaves the noun before a particle, a mark, a suffix or at the end, and a word not in the list", () => {
    const cases: readonly (readonly Morpheme[])[] = [
      [MANABIYA, morpheme("で", "助詞", "格助詞")],
      [MANABIYA, morpheme("、", "記号", "読点")],
      [MANABIYA, morpheme("たち", "名詞", "接尾")],
      [MANABIYA],
      [morpheme("部屋", "名詞"), morpheme("成長", "名詞", "サ変接続")],
    ];
    cases.forEach((sequence) => assert.deepEqual(readFusedYa(sequence, VOCABULARY), sequence));
    assert.deepEqual(readFusedYa([MANABIYA, morpheme("成長", "名詞")], new Set()), [MANABIYA, morpheme("成長", "名詞")]);
    assert.deepEqual(readFusedYa([], VOCABULARY), []);
  });
});

describe("no-doubled-joshi and 学びや", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("valid: や joining 学び and the next noun ends the の chain", () => {
    assert.equal(doubledJoshi("今月の自分自身の学びや成長の機会を振り返る。"), 0);
    assert.equal(doubledJoshi("日々の自分の学びや気づきの記録を残す。"), 0);
  });

  it("invalid: a chain with no や in it, or 学びや as a noun, is still reported", () => {
    assert.equal(doubledJoshi("今月の自分自身の学びの成長の機会を振り返る。"), 1);
    assert.equal(doubledJoshi("本社の営業部の学びやの建物の改修を進める。"), 1);
  });
});
