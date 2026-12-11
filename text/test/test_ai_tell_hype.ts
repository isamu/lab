import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// Hype words (革命的な, 可能性を解き放つ) are low-weight ai-tell entries: one alone says nothing, several together do.
// Self-written samples.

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

describe("ai-tell: hype words (ja)", () => {
  it("reports several of them in one post", () => {
    const source = "# 新しい棚\n\nこの棚は革命的な仕組みです。収納の可能性を解き放ちます。片付けを民主化し、部屋づくりのゲームを変えます。\n";
    assert.equal(aiTell(source).length, 1);
  });

  it("counts each one it lists, in its inflected forms", () => {
    const source =
      "# 棚\n\n革命的な棚です。可能性を解き放つ棚です。収納を民主化しました。ゲームを変える棚です。業界を変える棚です。究極の棚です。パラダイムシフトです。\n";
    const listed = ["革命的", "可能性を解き放つ", "民主化する", "ゲームを変える", "業界を変える", "究極の", "パラダイムシフト"];
    const found = phrasesAtAnyScore(source);
    assert.deepEqual(
      listed.filter((phrase) => !found.includes(phrase)),
      [],
    );
    assert.equal(found.length, listed.length);
  });

  it("leaves one of them alone in a post", () => {
    assert.deepEqual(aiTell("# 棚\n\nこの棚は、収納の考え方を変えた革命的な製品だと思う。\n"), []);
  });

  it("leaves a press release's hype alone", () => {
    const release = "# 新製品のお知らせ\n\n当社は、究極の座り心地を目指した革命的な椅子を発売します。価格は三万円です。\n";
    assert.deepEqual(aiTell(release, "business/press-release"), []);
  });

  it("leaves the words human documents use as much (再定義, 次世代, 画期的, 劇的)", () => {
    const source = "# 報告\n\nメソッドを再定義しました。次世代の担い手を育てます。画期的な成果です。費用は劇的に下がりました。\n";
    assert.deepEqual(phrasesAtAnyScore(source, "business/report"), []);
  });
});
