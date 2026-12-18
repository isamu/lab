import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// A summary whose first sentence defines the topic again (在庫表は、…ための道具です). Every example here is self-written.

const RULE = "closing-cliche";
const BODY = "# 在庫表の使い方\n\n在庫表には、棚ごとの数を書きます。\n\n## 書き方\n\n朝に一度、棚の前で数えます。\n\n";

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (closing: string, genre = "blog/tech") =>
  runRules(buildDocument("t.md", `${BODY}${closing}\n`, ja), loadRules(ja.id), {}, true, genre).findings.filter((finding) => finding.rule === RULE);

describe("closing-cliche: a summary that defines the topic again", () => {
  const redefinitions = [
    "在庫表は、棚の数を全員で確かめるための道具です。",
    "在庫表は、発注の量を決めるための仕組みです。",
    "在庫の管理は、記憶ではなく記録で支えるものです。",
    "cron は、決まった時刻に仕事を動かすための仕組みです。",
  ];
  for (const sentence of redefinitions)
    it(`reports ${sentence}`, () => {
      const found = findingsOf(`## まとめ\n\n${sentence}朝のうちに数えてください。`);
      assert.deepEqual(
        found.map(({ quote, variant }) => ({ quote, variant })),
        [{ quote: sentence, variant: "redefines" }],
      );
    });

  it("reads the other headings that close a text", () => assert.equal(findingsOf(`## おわりに\n\n${redefinitions[0] ?? ""}`).length, 1));

  it("reports a stock closing beside it once each", () => {
    const found = findingsOf(`## まとめ\n\n${redefinitions[0] ?? ""}いかがでしたか。`);
    assert.deepEqual(
      found.map((finding) => finding.variant),
      ["redefines", undefined],
    );
  });

  it("leaves it alone outside a blog", () => assert.deepEqual(findingsOf(`## まとめ\n\n${redefinitions[0] ?? ""}`, "business/proposal"), []));

  const ordinary = [
    ["a definition under another heading", "## 在庫表とは\n\n在庫表は、棚の数を全員で確かめるための道具です。"],
    ["a definition that is not the first sentence", "## まとめ\n\n朝に数えると、夕方の発注が早くなりました。在庫表は、棚の数を確かめるための道具です。"],
    ["a result", "## まとめ\n\n在庫表を使うと、発注の間違いが減りました。"],
    ["where the thing came from", "## まとめ\n\nこの在庫表は、前の店長が作ったものです。"],
    ["a judgement", "## まとめ\n\n在庫の管理は、思ったより難しいものです。"],
    ["a sentence with no topic", "## まとめ\n\nどれも、棚の数を確かめるための道具です。"],
    ["a list", "## まとめ\n\n- 在庫表は、棚の数を確かめるための道具です。"],
  ] as const;
  for (const [what, closing] of ordinary) it(`leaves ${what} alone`, () => assert.deepEqual(findingsOf(closing), []));
});
