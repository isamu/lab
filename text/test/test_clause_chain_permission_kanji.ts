import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: a permission ending written in other kanji (書いても好い, 書いても宜しい) closes the sentence's one predicate, as
// してもよい does; its て ends no clause. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;
const CHAIN = "資料を調べて、内容をまとめ、課長に報告したが、返事がないので、";

describe("clause-chain: 漢字で書いた許可の結び", () => {
  it("「しても好い」「しても宜しい」は数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}もう一度送っても好い。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}もう一度送っても宜しい。`), []);
  });

  it("許可でない「ても」（何度送っても届かない）は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}何度送っても届かない。`), ["一文に節が 6 つつながっています（5 つまで）"]);
  });
});
