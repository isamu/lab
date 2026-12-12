import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// weasel-word: 両論を並べるだけで、誰の意見かを言わない「という意見もあります」「という声もあります」。例文はすべて自作。

const findingsOf = (source: string, genre = "blog/essay"): readonly string[] => namedRuleRun("weasel-word", `${source}\n`, ja, "a.md", genre).findings;

describe("weasel-word: 誰のものか言わない「意見もあります」「声もあります」", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("出典の無い両論の言い回しを指す", () => {
    assert.equal(findingsOf("紙の手帳が良いという意見もあります。").length, 1);
    assert.equal(findingsOf("料金が高いという声もあります。").length, 1);
  });

  it("会議録や演説が出た意見を伝える「との意見もあり」「心配の声もありました」は指さない", () => {
    assert.deepEqual(findingsOf("期限を延ばすべきとの意見もあり、次回に諮ることとした。", "business/meeting-notes"), []);
    assert.deepEqual(findingsOf("準備の遅れを心配する声もありましたが、予定どおり開きました。"), []);
  });
});
