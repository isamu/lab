import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// orthographic-variant: 副詞の句を結ぶ「〜ことなく」は、形容詞の「無い」（効果の無い）と比べない。例文はすべて自作。

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, ja).findings;

before(async () => {
  await ja.prepare?.({ pos: true });
});

const ADJECTIVE = "# 記録\n\n効果の無い練習は続かない。予定にまとまりが無い。";

describe("orthographic-variant: 〜ことなく", () => {
  it("「ことなく」「事なく」を形容詞の「無い」と比べない", () => {
    assert.deepEqual(findingsOf(`${ADJECTIVE}一日も欠かすことなく、日誌を書いた。\n`), []);
    assert.deepEqual(findingsOf(`${ADJECTIVE}一日も欠かす事なく日誌を書いた。\n`), []);
  });

  it("助詞を挟む形と「ことなくて」は形容詞なので、今までどおり比べる", () => {
    assert.equal(findingsOf(`${ADJECTIVE}金はあるが、時間がない。\n`).length, 1);
    assert.equal(findingsOf(`${ADJECTIVE}困ることなくても備える。\n`).length, 1);
  });

  it("「ことなく」どうしは書き方のゆれを比べる", () => {
    const source = "# 記録\n\n止まることなく進む。休むことなく進む。飽きることなく進む。迷うこと無く進む。\n";
    assert.equal(findingsOf(source).length, 1);
  });
});
