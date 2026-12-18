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

describe("orthographic-variant: 日付・知らせる手だて・決まった言い方の「もって」", () => {
  it("日付、書面、公報、何に付く「をもって」は、動詞の「持つ」と比べない", () => {
    const means = ["届け出た日をもって効力が生じる。", "この書面をもって通知とする。", "結果は公報をもって公にする。", "何をもって完了とするかを決める。"];
    means.forEach((sentence) => assert.deepEqual(findingsOf(`${HELD}${sentence}\n`), [], sentence));
  });

  it("「まずもって」と「をもってしても」は、動詞の「持つ」と比べない", () => {
    assert.deepEqual(findingsOf(`${HELD}まずもって御礼を申し上げる。\n`), []);
    assert.deepEqual(findingsOf(`${HELD}最新の装置をもってしても防げない。\n`), []);
  });

  it("漢字の「まず持って」は動詞の「持つ」で、かなの「もつ」と比べる", () => {
    assert.equal(findingsOf("# 手順\n\n鍵をもつ。権限をもつ人が開ける。袋をもつ人が待つ。まず持っていくのは箱だ。\n").length, 1);
  });
});

describe("orthographic-variant: 読みが同じで別の語", () => {
  it("とれた所を言う「産」を、人に付ける「さん」と比べない", () => {
    assert.deepEqual(findingsOf("# 記録\n\n担当さんに聞く。業者さんに頼む。店長さんも来る。海外産の豆を使う。\n"), []);
  });

  it("「措く」を「置く」のかなと比べない", () => {
    assert.deepEqual(findingsOf("# 記録\n\n棚におく。机におく。重きをおく。値段の話はしばらく措いて、味の話をする。\n"), []);
  });

  it("法務のジャンルでは、行いの「引受け」と複合語の「引受」を比べない。ほかのジャンルでは比べる", () => {
    const source = "# 規程\n\n債務引受の契約を結ぶ。債務引受は書面による。債務引受の効力を定める。引受人の債務の引受けがあったときは知らせる。\n";
    const inGenre = (genre: string): readonly string[] => namedRuleRun("orthographic-variant", source, ja, "a.md", genre).findings;
    assert.deepEqual(inGenre("legal/statute"), []);
    assert.equal(inGenre("business/report").length, 1);
  });
});
