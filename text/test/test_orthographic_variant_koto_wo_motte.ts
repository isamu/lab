import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// orthographic-variant: 手に持てない語（こと）に「を」を付けた後の「もって」は「以て」で、動詞の「持つ」と比べない。例文はすべて自作。

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, ja).findings;

before(async () => {
  await ja.prepare?.({ pos: true });
});

const HELD = "# 手順\n\n鍵を持つ。権限を持つ人が開ける。箱を持って運ぶ。";

describe("orthographic-variant: 〜ことをもって", () => {
  it("「ことをもって」を動詞の「持つ」と比べない", () => {
    assert.deepEqual(findingsOf(`${HELD}届け出たことをもって「受付」とする。\n`), []);
  });

  it("「事をもって」も動詞の「持つ」と比べない", () => {
    assert.deepEqual(findingsOf(`${HELD}決めた事をもって「完了」とみなす。\n`), []);
  });

  it("手に持てる物の後の「もって」は今までどおり比べる", () => {
    assert.equal(findingsOf(`${HELD}荷物をもって歩く。\n`).length, 1);
  });

  it("「ことをもって」どうしは書き方のゆれを比べる", () => {
    const source = [
      "# 手順\n",
      "届け出たことを持って「受付」とする。書いたことを持って「提出」とする。",
      "払ったことを持って「完了」とする。決めたことをもって「確定」とする。\n",
    ].join("\n");
    assert.equal(findingsOf(source).length, 1);
  });
});
