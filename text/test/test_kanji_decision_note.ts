import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { measuredOffOn } from "../scripts/rules-measure-files.ts";

// max-kanji-continuous: 会議や組織の名前の後ろの「決定」「決議」（〜協議会決定）は、その会議が決めたことを言う語で、名前の外。例文は自作。

const RULES = loadRules("ja");
const KANJI_AT_BUSINESS = { "max-kanji-continuous": RULES.find((rule) => rule.id === "max-kanji-continuous")?.by_genre?.["business"]?.normal ?? 0 };

const kanjiWords = (source: string): string[] =>
  runRules(buildDocument("t.md", source, ja), RULES, measuredOffOn("business/report"), true, "business/report", KANJI_AT_BUSINESS)
    .findings.filter((finding) => finding.rule === "max-kanji-continuous")
    .map((finding) => String(finding.values?.["word"]));

describe("max-kanji-continuous: 会議の名前の後ろの決定・決議", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("valid: 組織の語で閉じる名前の後ろの「決定」「決議」は、その会議が決めたことを言う語", () => {
    assert.deepEqual(kanjiWords("「青葉市職員研修指針」（令和5年4月1日職員研修運営協議会決定）に沿って研修を進めた。\n"), []);
    assert.deepEqual(kanjiWords("この方針は青葉市地域交通審議会決議を受けて定めた。\n"), []);
  });

  it("invalid: 決定を外しても長い名前と、組織の語で閉じない連なりは数える", () => {
    assert.deepEqual(kanjiWords("来週の新規顧客獲得施策検討会議決定を待つ。\n"), ["新規顧客獲得施策検討会議"]);
    assert.deepEqual(kanjiWords("市は地域交通路線再編方針決定を急いだ。\n"), ["地域交通路線再編方針決定"]);
  });
});
