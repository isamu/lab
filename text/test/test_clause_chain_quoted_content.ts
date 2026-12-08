import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: a clause that という or といった takes after a comma (〜を公開する、という制度) is the content that word names, and
// numbered items before it ((1)…する、(2)…する、という) are its parts; neither chains a clause. A particle the tokenizer reads
// after a noun (編集者および読者) joins nouns, not clauses. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;
const SIX = ["一文に節が 6 つつながっています（5 つまで）"];
const CHAIN = "資料を調べて、内容をまとめ、課長に報告したが、返事がないので、";

describe("clause-chain: 「という」で受ける中身", () => {
  it("読点のあとの「という」「といった」が受ける節は数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}期限を延ばす、という案を出した。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}期限を延ばす、といった案を出した。`), []);
  });

  it("番号を振って並べた中身（（1）…、（2）…、という）は、番号の前の読点で節をつながない", () => {
    const numbered = "会員を（1）資料を受け取る、（2）資料を受け取って返事をする、（3）返事を書く、（4）何もしない、という四つに分け、返事の数を比べた。";
    assert.deepEqual(findingsOf(numbered), []);
  });

  it("番号を振っても、「という」で受けずに述語へ続く手順（（1）…し、（2）…し、）は数える", () => {
    const steps = "会員は（1）資料を受け取り、（2）内容を読み、（3）返事を書き、（4）封筒に入れ、（5）事務局に送り、控えを残す。";
    assert.deepEqual(findingsOf(steps), SIX);
  });

  it("言い切った節を読点のあと「そういう」「こうした」と名詞で受け直して文を結ぶもの（延ばす、そういう案です）は数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}期限を延ばす、そういう案です。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}期限が短い、こうした状況である。`), []);
    assert.deepEqual(findingsOf(`${CHAIN}返事は届いていない、そういう状況でございます。`), []);
    assert.deepEqual(findingsOf(`資料を調べて、内容をまとめ、課長に報告したが、返事は届いていない、そういう状況ですけれども、もう一度送った。`), []);
  });

  it("受け直した名詞から文が続くもの、連用の形や助詞で止めた節は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}期限を延ばす、そういう案を出した。`), SIX);
    assert.deepEqual(findingsOf(`${CHAIN}期限を延ばし、そうした案です。`), SIX);
    assert.deepEqual(findingsOf(`資料を調べて、内容をまとめ、課長に報告したが、返事がないので、期限が近いので、そういう状況です。`), SIX);
  });

  it("読点のあとに節が続くもの（延ばし、案を出した）は数える", () => {
    assert.deepEqual(findingsOf(`${CHAIN}期限を延ばし、案を出した。`), SIX);
  });

  it("名詞のあとの「および」は数えない", () => {
    assert.deepEqual(findingsOf(`${CHAIN}担当者および部長に送った。`), []);
  });
});
