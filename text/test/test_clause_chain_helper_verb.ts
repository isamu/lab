import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: a helper verb after て or つつ (暮らしておられた, 増えつつある) makes one predicate with the verb before it; it
// ends no clause, as 調べている does. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;
const SIX = ["一文に節が 6 つつながっています（5 つまで）"];
const CHAIN = "資料を調べて、内容をまとめ、課長に報告したが、返事がないので、";

describe("clause-chain: 補助動詞へのつなぎ", () => {
  it("敬った「ておられる」は数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}課長は返事を待っておられた。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}課長は返事を待っておられます。`), []);
  });

  it("「つつある」は数えない。後ろに節が続く「つつ」（読みつつ書いた）は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}返事は届きつつある。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}資料を読みつつ返事を書いた。`), SIX);
  });
});
