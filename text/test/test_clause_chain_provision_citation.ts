import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// clause-chain: a statute names a provision as applied with other words (読み替えて適用する, 読み替えて準用する). The て joins two
// verbs into the one act the citation names; it ends no clause. 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("clause-chain", `${source}\n`, ja).findings;

describe("clause-chain: 条の引用の「読み替えて」", () => {
  it("引用の中の「読み替えて適用する」「読み替えて準用する」は数えない", () => {
    const citation = [
      "組合は、第三条（第二項の規定を第九条の規定により読み替えて適用する場合を含む。）、",
      "第四条（第一項の規定を第九条の規定により読み替えて適用する場合を含む。）、",
      "第五条（第三項の規定を第九条の規定により読み替えて適用する場合を含む。）、",
      "第六条において読み替えて準用する第七条、第八条において読み替えて準用する第十条、",
      "第十一条において読み替えて準用する第十二条、第十三条において読み替えて準用する第十四条、",
      "第十五条において読み替えて準用する第十六条又は第十七条において読み替えて準用する第十八条の規定に違反したときは、",
      "当該組合員に対し、必要な措置をとるべき旨を勧告することができる。",
    ].join("");
    assert.deepEqual(namedRuleRun("clause-chain", `${citation}\n`, ja, "a.md", "legal/statute").findings, []);
  });

  it("同じ動詞でも、他の動詞に続かない「読み替えて」（読み替えて、）は数える", () => {
    assert.deepEqual(findingsOf("資料を調べて、内容をまとめ、課長に報告したが、返事がないので、言葉を読み替えて、もう一度送った。"), [
      "一文に節が 6 つつながっています（5 つまで）",
    ]);
  });
});
