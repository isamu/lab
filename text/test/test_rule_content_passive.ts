import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 決まりの中身を言う「〜こととされている」「施行される」と、名簿の中身を言う「登録されている」。例文はすべて自作。

const RULE = "agentless-passive";

const reported = (text: string): boolean =>
  runRules(buildDocument("t.md", `# T\n\n${text}\n`, ja), loadRules("ja"), { [RULE]: "normal" }, false, "business/report").findings.some(
    (finding) => finding.rule === RULE,
  );

describe("agentless-passive (ja): 決まりの中身を言う受動", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  [
    "契約書によれば、会社は人件費を計上できることとされている。",
    "各課は毎年、防災訓練を行うこととされています。",
    "制度が来月から施行され、会員の情報は名簿に登録されています。",
    "報告は月末までに行うこととされていた。",
    "改正した条例は来年4月1日に施行されます。",
    "新しい規則はすでに施行されている。",
  ].forEach((text) => {
    it(`指さない: ${text}`, () => assert.equal(reported(text), false));
  });

  [
    "会議の結果、作業を来月に延ばすこととされた。",
    "毎年報告することとされており、各課で点検が進められている。",
    "対応には不満があったとされています。",
    "原因は設定の誤りだとされている。",
    "開始の日が見直された。",
    "新しい条例が施行された。",
    "新しい会員が登録された。",
  ].forEach((text) => {
    it(`指す: ${text}`, () => assert.equal(reported(text), true));
  });
});
