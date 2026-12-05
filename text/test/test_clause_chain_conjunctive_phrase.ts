import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: a conjunctive particle written with the word after it as one phrase (送ると同時に) says when, not if; it chains
// no clause of its own. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;
const SIX = ["一文に節が 6 つつながっています（5 つまで）"];
const CHAIN = "資料を調べて、内容をまとめ、課長に報告したが、返事がないので、";

describe("clause-chain: 接続助詞を後ろの語と合わせた言い回し", () => {
  it("「と同時に」（送ると同時に）は数えない。条件の「と」（送ると届く）は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}もう一度送ると同時に電話した。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}もう一度送ると同時に、電話した。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}もう一度送ると翌日に届いた。`), SIX);
  });

  it("文や読点の頭で前の文を受ける「それだのに」は数えない。中身のある節（原因はそれだのに）は数える", () => {
    assert.deepEqual(findingsOf(`それだのに${CHAIN}もう一度送った。`), []);
    assert.deepEqual(findingsOf(`雨だった。しかし、それだのに${CHAIN}もう一度送った。`), []);
    assert.deepEqual(findingsOf(`原因はそれだのに${CHAIN}もう一度送った。`), SIX);
  });
});
