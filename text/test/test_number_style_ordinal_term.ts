import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { ordinalTermVariants } from "../packages/chaff/src/detectors/ordinal-term-variant.ts";

// number-style-consistency: 番号を含む一つの語（第一種園芸資材取扱業）を、漢数字と算用数字で書き分けている所。例文は自作。

const findingsOf = (source: string, genre = "docs/faq"): readonly string[] => namedRuleRun("number-style-consistency", source, ja, "a.md", genre).findings;

const sentence = (text: string, start = 0): { text: string; span: { start: number; end: number } } => ({ text, span: { start, end: start + text.length } });

describe("ordinalTermVariants", () => {
  it("同じ番号の同じ語を、少ないほうの数字の書き方で書いた所を言う。語の後ろが長くても（〜業者）同じ語", () => {
    const found = ordinalTermVariants(
      [
        sentence("第一種園芸資材取扱業の登録を受けます。"),
        sentence("第一種園芸資材取扱業は届け出ます。", 30),
        sentence("第一種園芸資材取扱業に当たります。", 60),
        sentence("第１種園芸資材取扱業者に限ります。", 90),
      ],
      34,
    );
    assert.deepEqual(
      found.map((finding) => [finding.values?.["written"], finding.values?.["usual"], finding.values?.["offset"]]),
      [["第１種園芸資材取扱業", "第一種園芸資材取扱業", 90]],
    );
  });

  it("番号の違う語（第一種と第二種）、語の無い番号（第１項）、書き方が一つ、同数、空は言わない", () => {
    assert.deepEqual(ordinalTermVariants([sentence("第一種園芸資材取扱業と第２種園芸資材取扱業"), sentence("第二種園芸資材取扱業")], 34), []);
    assert.deepEqual(ordinalTermVariants([sentence("第一項と第一項と第１項。")], 34), []);
    assert.deepEqual(ordinalTermVariants([sentence("第一種園芸資材取扱業と第一種園芸資材取扱業")], 34), []);
    assert.deepEqual(ordinalTermVariants([sentence("第一種園芸資材取扱業と第１種園芸資材取扱業")], 34), []);
    assert.deepEqual(ordinalTermVariants([], 34), []);
  });

  it("鉤括弧で引いた題の中の語（「…第一次報告」）は、引いたものの書き方なので数えない", () => {
    assert.deepEqual(
      ordinalTermVariants([sentence("「園芸に関する第一次報告書」を読む。"), sentence("第1次報告書は短い。"), sentence("第1次報告書の後に出た。")], 34),
      [],
    );
  });

  it("全角と半角の違いだけ（第1種と第１種）は幅の問題なので言わない", () => {
    assert.deepEqual(ordinalTermVariants([sentence("第1種園芸資材取扱業、第1種園芸資材取扱業、第１種園芸資材取扱業")], 34), []);
  });
});

describe("number-style-consistency: 番号を含む語", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("漢数字で書く語を、一か所だけ算用数字で書いた所を言う", () => {
    const source =
      "# 登録\n\n第一種園芸資材取扱業の登録を受けます。\n\n第一種園芸資材取扱業は届け出ます。\n\n第一種園芸資材取扱業に当たります。\n\n第１種園芸資材取扱業者に限ります。\n";
    assert.equal(findingsOf(source).length, 1);
  });
});
