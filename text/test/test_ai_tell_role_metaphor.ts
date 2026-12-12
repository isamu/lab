import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// Role metaphors (道しるべ, 右腕, 相棒), calqued metaphors (時間が返ってくる, 余白が生まれる) and stiff sales phrasing
// (兼ね備えた, パフォーマンスを発揮) are low-weight ai-tell entries: one alone says nothing, several together do. Self-written samples.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const aiTell = (source: string, genre = "blog/tech") =>
  runRules(buildDocument("t.md", source, ja), loadRules(ja.id), {}, true, genre).findings.filter((finding) => finding.rule === "ai-tell");

/** The phrases ai-tell holds in a source when any score is reported (limit 0). */
const phrasesAtAnyScore = (source: string, genre = "blog/tech"): string[] =>
  runRules(buildDocument("t.md", source, ja), loadRules(ja.id), {}, true, genre, { "ai-tell": 0 })
    .findings.filter((finding) => finding.rule === "ai-tell")
    .flatMap((finding) => String(finding.values["word"]).split("、"));

describe("ai-tell: role metaphors, calques and sales phrasing (ja)", () => {
  it("reports several of them in one post", () => {
    const source = "# 新しい道具\n\nこの道具は仕事の道しるべであり、頼れる相棒です。自動化で毎朝の三十分が返ってきます。\n";
    assert.equal(aiTell(source).length, 1);
  });

  it("counts each one it lists, in its inflected forms", () => {
    const source = [
      "# 道具",
      "",
      "方針は道しるべです。",
      "AIを右腕として使います。",
      "毎日の相棒です。",
      "時間が返ってきました。",
      "予定に余白が生まれます。",
      "軽さと強さを兼ね備えた鞄です。",
      "高いパフォーマンスを発揮します。",
      "作業をスムーズにサポートします。",
      "",
    ].join("\n");
    const listed = ["道しるべ", "右腕として", "相棒", "時間が返ってくる", "余白が生まれる", "を兼ね備えた", "パフォーマンスを発揮", "スムーズにサポート"];
    const found = phrasesAtAnyScore(source);
    assert.deepEqual(
      listed.filter((phrase) => !found.includes(phrase)),
      [],
    );
    assert.equal(found.length, listed.length);
  });

  it("leaves one of them alone in a post", () => {
    assert.deepEqual(aiTell("# 鞄\n\n軽さと強さを兼ね備えた鞄を買った。\n"), []);
  });

  it("leaves the words human documents use as much (灯台, 司令塔) and the literal senses", () => {
    const source = "# 報告\n\n輝く灯台のような国を目指します。政府の司令塔機能を強化します。右腕を上げて体操をします。\n";
    assert.deepEqual(phrasesAtAnyScore(source, "business/report"), []);
  });
});
