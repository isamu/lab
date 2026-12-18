import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 書き手のいまの見通しを言う「予想される」は、受動ではなく自発。例文はすべて自作。

const RULE = "agentless-passive";

const reported = (text: string): boolean =>
  runRules(buildDocument("t.md", `# T\n\n${text}\n`, ja), loadRules("ja"), { [RULE]: "normal" }, false, "business/report").findings.some(
    (finding) => finding.rule === RULE,
  );

describe("agentless-passive (ja): 書き手の見通しを言う「予想される」", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  ["連休中は道路の混雑が予想されます。", "需要は来年も続くことが予想される。", "大雨が予想され、早めの帰宅を勧めます。"].forEach((text) => {
    it(`指さない: ${text}`, () => assert.equal(reported(text), false));
  });

  ["このままでは人手の不足が予想され、店は厳しい状況に置かれていると言えます。", "本社と工場ごとに支部が置かれ、会議を開いています。"].forEach((text) => {
    it(`指さない（置かれた立場や場所）: ${text}`, () => assert.equal(reported(text), false));
  });

  [
    "机の上に書類が置かれた。",
    "当初は黒字が予想された。",
    "来期は増益が予想されている。",
    "遅れが予想されていました。",
    "住民の協力が期待されます。",
    "予想が外され、計画が見直された。",
  ].forEach((text) => {
    it(`指す: ${text}`, () => assert.equal(reported(text), true));
  });
});
