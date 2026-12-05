import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 表記ゆれ（orthographic-variant）: 辞書が字ごとに切る漢字の語（細物、董事）。切られた字（物、事）を、かなで書く別の語と比べない。例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, ja).findings;

describe("orthographic-variant: 字ごとに切られる漢字の語", () => {
  it("細物 の 物 を、形式名詞の もの と比べない", () => {
    assert.deepEqual(findingsOf("精密細物ばねを作る。良いものを作る。新しいものを売る。古いものを直す。\n"), []);
  });

  it("董事 の 事 を、ごと と比べない（董事会、董事長）", () => {
    assert.deepEqual(findingsOf("同社の董事会で決めた。部署ごとに分ける。人ごとに分ける。\n"), []);
    assert.deepEqual(findingsOf("董事長が来た。部署ごとに分ける。人ごとに分ける。\n"), []);
  });

  it("名詞の 物 と もの のゆれは、細物 があっても言う", () => {
    assert.deepEqual(findingsOf("細物ばねを作る。良いものを作る。新しいものを売る。古いものを直す。安い物を買う。\n"), [
      "「物」と書いています（この文書はふつう「もの」と書く語です。4 箇所のうち 1 箇所が違う）",
    ]);
  });
});
