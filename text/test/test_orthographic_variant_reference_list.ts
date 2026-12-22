import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// orthographic-variant (ja): 文献一覧の項目の題や機関の名前は、引いた側の書き方。書き手の文の書き方と比べない。例文はすべて自作。

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, ja, "a.md", "academic/paper").findings;

before(async () => {
  await ja.prepare?.({ pos: true });
});

const REFERENCES = [
  "References",
  "",
  "- [1]  青葉太郎．地域医療及び介護の連携．青葉医学．2020;3(1):1-9. https://example.org/1",
  "- [2]  青葉市．保健及び福祉の計画．2021. https://example.org/2",
  "- [3]  緑川花子．医療及び福祉の歩み．緑川書房．2019. https://example.org/3",
  "",
].join("\n");

describe("orthographic-variant: 文献一覧の項目", () => {
  it("valid: 文献の題の書き方（及び）は、書き手の文の書き方（および）と比べない", () => {
    assert.deepEqual(findingsOf(`# 総説\n\n医療および介護の制度を整理する。\n\n${REFERENCES}`), []);
  });

  it("invalid: 文献一覧の中の少ないほうの書き方は、今までどおり指す", () => {
    const source = `# 総説\n\n医療及び介護を見る。保健及び福祉を見る。\n\nReferences\n\n- [1]  青葉太郎．地域医療および介護の連携．青葉医学．2020;3(1):1-9. https://example.org/1\n`;
    assert.equal(findingsOf(source).length, 1);
  });

  it("invalid: 書き手の文どうしのゆれは、文献一覧があっても指す", () => {
    const source = `# 総説\n\n医療および介護を見る。保健および福祉を見る。教育および研究を見る。医療及び福祉を見る。\n\n${REFERENCES}`;
    assert.equal(findingsOf(source).length, 1);
  });
});
