import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: a particle written with a verb (部長も含めて, 話によると, 前回と比較して) relates the
// noun before it to the predicate; it ends no clause. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;
const SIX = ["一文に節が 6 つつながっています（5 つまで）"];
const CHAIN = "資料を調べて、内容をまとめ、課長に報告したが、返事がないので、";

describe("clause-chain: 動詞を含んだ助詞の形", () => {
  it("「も」で受けた「含めて」（部長も含めて）は数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}部長も含めてもう一度送った。`), []);
  });

  it("決まった形で書く言い回し（によると、によれば）は数えない。同じ動詞の他の形（雨が降っても、彼に任せると）は数える", () => {
    assert.deepEqual(findingsOf(`課長の話によると、${CHAIN}もう一度送った。`), []);
    assert.deepEqual(findingsOf(`課長の話によれば、${CHAIN}もう一度送った。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}雨が降っても書類を届けた。`), SIX);
    assert.deepEqual(findingsOf(`${CHAIN}彼に任せると早く届いた。`), SIX);
  });

  it("名詞に読点で区切った「にしても、」（その方法にしても、）は数えない。述語を続けた形（方法にしてもそうですし）と、動詞や形容詞の後ろ（行くにしても、）は数える", () => {
    assert.deepEqual(findingsOf(`その方法にしても、${CHAIN}もう一度送った。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}方法にしてもそうですし、もう一度送った。`), ["一文に節が 7 つつながっています（5 つまで）"]);
    assert.deepEqual(findingsOf(`行くにしても、${CHAIN}もう一度送った。`), SIX);
    assert.deepEqual(findingsOf(`高いにしても、${CHAIN}もう一度送った。`), SIX);
  });

  it("形容動詞のあとの「に」は、語ごと載せた言い回し（必要に応じて）だけを数えない。載せていない語（柔軟に応じて、静かに歩いて）は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}必要に応じてもう一度送った。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}柔軟に応じてもう一度送った。`), SIX);
    assert.deepEqual(findingsOf(`${CHAIN}静かに歩いて書類を届けた。`), SIX);
  });

  it("名詞に「する」が付いた言い回し（前回と比較して）も載せたものは数えない。助詞の違うもの（資料を比較して）は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}前回と比較して早めに送った。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}資料を比較して早めに送った。`), SIX);
  });

  it("「を踏まえつつ」は数えない。「を踏まえ」と、載せていない動詞の「つつ」（書類を読みつつ）は数える", () => {
    assert.deepEqual(findingsOf(`現状を踏まえつつ、${CHAIN}もう一度送った。`), []);
    assert.deepEqual(findingsOf(`現状を踏まえ、${CHAIN}もう一度送った。`), SIX);
    assert.deepEqual(findingsOf(`書類を読みつつ、${CHAIN}もう一度送った。`), SIX);
  });

  it("比べる言い回しの「と異なり」は数えない。助詞の違うもの（意見が異なり）は数える", () => {
    assert.deepEqual(findingsOf(`前回と異なり、${CHAIN}もう一度送った。`), []);
    assert.deepEqual(findingsOf(`意見が異なり、${CHAIN}もう一度送った。`), SIX);
  });

  it("様子を言う「愛情を持って」「責任を持って」は数えない。物を持つ「資料を持って」は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}愛情を持って育てた。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}責任を持って対応した。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}資料を持って会議に出た。`), SIX);
  });
});
