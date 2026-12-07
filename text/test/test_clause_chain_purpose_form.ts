import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: the purpose form すべく (改善すべく、) says what for, as 改善するため、 does; it chains no clause. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;
const SIX = ["一文に節が 6 つつながっています（5 つまで）"];
const CHAIN = "資料を調べて、内容をまとめ、課長に報告したが、返事がないので、";

describe("clause-chain: 目的を言う「すべく」", () => {
  it("読点の前の「すべく」は「するため」と同じく数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}期限に間に合わせるべく、もう一度送った。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}期限に間に合わせるため、もう一度送った。`), []);
  });

  it("読点で止めた動詞（間に合わせ、）は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}期限に間に合わせ、もう一度送った。`), SIX);
  });
});
