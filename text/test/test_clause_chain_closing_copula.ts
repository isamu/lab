import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: a conjunctive particle closed by a copula (遅れたからです, 足りないからである) is the predicate of the sentence,
// said as a reason; it chains nothing after it. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;
const SIX = ["一文に節が 6 つつながっています（5 つまで）"];
const CHAIN = "資料を調べて、内容をまとめ、課長に報告したが、返事がないので、";

describe("clause-chain: 「からです」で結ぶ文", () => {
  it("「から」のあとに「です」「である」が来て文が終わるときは数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}もう一度送ったのは、期限が近いからです。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}もう一度送ったのは、期限が近いからである。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}もう一度送ったのは、期限が近いからだ。`), []);
  });

  it("後ろに節が続く「から」（近いから送った）は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}期限が近いから、もう一度送った。`), SIX);
  });
});
