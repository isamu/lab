import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 「れる/られる」を付けても受動にならない他動詞（見受ける・受賞）。例文はすべて自作。

const RULE = "agentless-passive";

const reported = (text: string): boolean =>
  runRules(buildDocument("t.md", `# T\n\n${text}\n`, ja), loadRules("ja"), { [RULE]: "normal" }, false, "business/report").findings.some(
    (finding) => finding.rule === RULE,
  );

describe("agentless-passive (ja): 受動にならない他動詞", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  ["調べたところ、適正とは言えない事態が見受けられた。", "入力の誤りも見受けられます。", "山田先生が今年の文学賞を受賞されました。"].forEach((text) => {
    it(`指さない: ${text}`, () => assert.equal(reported(text), false));
  });

  ["新しい文学賞が創設されました。", "賞状が授与された。", "荷物が受け取られた。", "来期の予算が承認されました。"].forEach((text) => {
    it(`指す: ${text}`, () => assert.equal(reported(text), true));
  });

  it("同じ文にほかの受動があれば指す", () => assert.equal(reported("誤りが見受けられ、書類が差し戻された。"), true));
});
