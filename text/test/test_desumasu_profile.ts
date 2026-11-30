import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 敬称の付いた人の名前を見出しにし、職業だけの文で始まる節（### 山田花子さん / 写真家。…）は寄稿者の紹介で、
// 紹介は常体で書くのが慣例なので、文末の調子をページと比べない。例文はすべて自作。

const findingsOf = (source: string): readonly string[] => namedRuleRun("no-mixed-desumasu", source, ja, "a.md", "blog/owned-media").findings;

const page = ["## 今月の特集", "", "梅雨の季節になりました。雨の日の備えを確かめましょう。窓口では相談も受け付けています。お気軽にお越しください。", ""].join(
  "\n",
);

const profile = (heading: string, opening: string): string =>
  [`### ${heading}`, "", `${opening}街の風景を撮り続け、国内外の写真展で高い評価を得ている。雑誌の表紙も手がける。`, ""].join("\n");

describe("no-mixed-desumasu: 寄稿者の紹介の節", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("敬称の付いた名前の見出しの下で、職業だけの文で始まる紹介は比べない", () => {
    assert.deepEqual(findingsOf(`${profile("山田花子（やまだ はなこ）さん", "写真家。")}\n${page}`), []);
    assert.deepEqual(findingsOf(`${profile("山田花子氏", "写真家。")}\n${page}`), []);
  });

  it("敬称の無い見出しや、職業で始まらない節の同じ文は、これまでどおり指す", () => {
    assert.equal(findingsOf(`${profile("今月の写真", "写真家。")}\n${page}`).length, 2);
    assert.equal(findingsOf(`${profile("山田花子さん", "")}\n${page}`).length, 2);
  });
});
