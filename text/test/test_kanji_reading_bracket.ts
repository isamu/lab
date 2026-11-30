import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { measuredOffOn } from "../scripts/rules-measure-files.ts";
import { givesReading } from "../packages/chaff/src/detectors/kanji-name-edge.ts";

// max-kanji-continuous: 連なりのすぐ後ろの丸括弧に仮名で読みを添えれば、書き手が読み方まで示した 1 つの名前。例文は自作。

const RULES = loadRules("ja");
const KANJI_AT_NORMAL = { "max-kanji-continuous": RULES.find((rule) => rule.id === "max-kanji-continuous")?.levels.normal ?? 0 };

const kanjiWords = (source: string, genre = "blog/essay"): string[] =>
  runRules(buildDocument("t.md", source, ja), RULES, measuredOffOn(genre), true, genre, KANJI_AT_NORMAL)
    .findings.filter((finding) => finding.rule === "max-kanji-continuous")
    .map((finding) => String(finding.values?.["word"]));

describe("max-kanji-continuous: 連なりの後ろの読みの括弧", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("valid: 連なり全体の読みを仮名で添えた名前は数えない", () => {
    assert.deepEqual(kanjiWords("西国三十三所観音霊場巡礼（さいこくさんじゅうさんしょかんのんれいじょうじゅんれい）は近畿を巡る古い巡礼路です。"), []);
    assert.deepEqual(kanjiWords("西国三十三所観音霊場巡礼(さいこく さんじゅうさんしょ かんのん れいじょう じゅんれい)は古い巡礼路です。"), []);
  });

  it("valid: 文書のどこかで読みを添えた名前は、文の中で使っても数えない", () => {
    assert.deepEqual(
      kanjiWords("西国三十三所観音霊場巡礼（さいこくさんじゅうさんしょかんのんれいじょうじゅんれい）を歩いた。\n\n西国三十三所観音霊場巡礼は一月かかる。\n"),
      [],
    );
  });

  it("invalid: 括弧が読みでないか、連なりの一部の読みしかなければ数える", () => {
    assert.deepEqual(kanjiWords("西国三十三所観音霊場巡礼（約千キロ）は古い巡礼路です。"), ["西国三十三所観音霊場巡礼"]);
    assert.deepEqual(kanjiWords("西国三十三所観音霊場巡礼（じゅんれい）は古い巡礼路です。"), ["西国三十三所観音霊場巡礼"]);
    assert.deepEqual(kanjiWords("来週、新規顧客獲得施策検討会議を開きます。"), ["新規顧客獲得施策検討会議"]);
  });

  it("reads the reading in the bracket right after the run only", () => {
    assert.equal(givesReading("四国遍路（しこくへんろ）", 0, 4), true);
    assert.equal(givesReading("四国遍路（しこく）", 0, 4), false);
    assert.equal(givesReading("四国遍路（へんろ）", 0, 4), false);
    assert.equal(givesReading("四国遍路 （しこくへんろ）", 0, 4), false);
    assert.equal(givesReading("四国遍路（シコクヘンロ）", 0, 4), false);
    assert.equal(givesReading("四国遍路", 0, 4), false);
    assert.equal(givesReading("四国遍路（）", 0, 4), false);
  });
});
