import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// orthographic-variant (ja): 動詞を読点で並べた所（撤回し、取り消し、又は変更する）の、辞書が名詞と読む動詞を、名詞（取消し）と比べない。例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, ja, "a.md", "legal/statute").findings;

describe("orthographic-variant: 読点で並べた動詞", () => {
  it("動詞の間の「取り消し」を、名詞の「取消し」と比べない", () => {
    assert.deepEqual(
      findingsOf(
        "# 規約\n\n取消しの請求は書面でする。取消しの効果は前に及ぶ。取消しの期間は一年とする。会員は申込みを確認し、取り消し、又は変更することができる。\n",
      ),
      [],
    );
  });

  it("名詞どうしの並び（申込み、取り消し、変更）は今までどおり名詞と比べる", () => {
    assert.equal(
      findingsOf("# 規約\n\n取消しの請求は書面でする。取消しの効果は前に及ぶ。取消しの期間は一年とする。申込み、取り消し、変更の手続を定める。\n").length,
      1,
    );
  });
});
