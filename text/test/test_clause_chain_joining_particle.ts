import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: a listed particle after a predicate and before a comma (整備を図るとともに、) closes a clause and adds the next
// one, as 図り、 does; the tokenizer reads it as a case particle. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;
const SIX = ["一文に節が 6 つつながっています（5 つまで）"];
const CHAIN = "資料を調べて、内容をまとめ、課長に報告したが、返事がないので、";

describe("clause-chain: 述語のあとで読点に続く「とともに」", () => {
  it("述語のあとの「とともに、」「と共に、」は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}日程を見直すとともに、もう一度送った。`), SIX);
    assert.deepEqual(findingsOf(`${CHAIN}日程を見直したと共に、もう一度送った。`), SIX);
    assert.deepEqual(findingsOf(`${CHAIN}手続が簡単であるとともに、費用も安い。`), SIX);
  });

  it("名詞のあと（課長とともに、）と、読点の続かない形（減るとともに税収も減る）は数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}課長とともに、もう一度送った。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}人が減るとともに仕事も減った。`), []);
  });
});
