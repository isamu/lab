import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// An answer that commits to nothing (ケースバイケースです, バランスが重要です). All text here is self-written.

before(async () => {
  await ja.prepare?.({ pos: true });
});

/** 密度を見る rule は短い文書を測らない。嵩を足すための本文。 */
const BULK = "棚の数を朝に数えます。数は表に書きます。夕方に表を見直します。".repeat(20);

/** The hedges excessive-hedging counts in a source when any density is reported (limit 0). */
const hedgesAtAnyDensity = (body: string): string[] =>
  runRules(buildDocument("t.md", `# 選び方\n\n${body}${BULK}`, ja), loadRules(ja.id), {}, true, "blog/tech", { "excessive-hedging": 0 })
    .findings.filter((finding) => finding.rule === "excessive-hedging" && finding.variant === undefined)
    .map((finding) => String(finding.values["matched"]));

describe("excessive-hedging: answers that commit to nothing", () => {
  it("counts ケースバイケース, バランスが重要 and 用途に応じて選ぶ", () => {
    assert.deepEqual(hedgesAtAnyDensity("どちらが良いかはケースバイケースです。"), ["ケースバイケース"]);
    assert.deepEqual(hedgesAtAnyDensity("ケース・バイ・ケースです。"), ["ケース・バイ・ケース"]);
    assert.deepEqual(hedgesAtAnyDensity("結局はバランスが重要です。"), ["バランスが重要"]);
    assert.deepEqual(hedgesAtAnyDensity("用途に応じて選びましょう。"), ["用途に応じて選ぶ"]);
  });

  it("leaves a choice that names its condition alone", () => {
    assert.deepEqual(hedgesAtAnyDensity("棚が二段なら小さい箱を選びます。"), []);
  });
});
