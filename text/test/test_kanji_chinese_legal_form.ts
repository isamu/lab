import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { measuredOffOn } from "../scripts/rules-measure-files.ts";

// max-kanji-continuous: 中国と台湾の会社の法人格（有限公司、股份有限公司、有限責任公司）は、株式会社と同じに名前を閉じる。
// 固有名詞を含む名前がそれで閉じれば、1 つの会社の正式名称で、書き手は割れない。例文の社名は自作。

const RULES = loadRules("ja");
const KANJI_AT_NORMAL = { "max-kanji-continuous": RULES.find((rule) => rule.id === "max-kanji-continuous")?.levels.normal ?? 0 };

const kanjiWords = (source: string, genre = "docs"): string[] =>
  runRules(buildDocument("t.md", source, ja), RULES, measuredOffOn(genre), true, genre, KANJI_AT_NORMAL)
    .findings.filter((finding) => finding.rule === "max-kanji-continuous")
    .map((finding) => String(finding.values?.["word"]));

describe("max-kanji-continuous: 中国と台湾の会社の法人格", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("valid: 地名を含み、有限公司・股份有限公司・有限責任公司で閉じる名前は数えない", () => {
    assert.deepEqual(kanjiWords("持分法適用会社である上海東方精密機械有限公司は、清算を結了した。\n"), []);
    assert.deepEqual(kanjiWords("当社は台湾北部電子股份有限公司と合弁契約を結んだ。\n"), []);
    assert.deepEqual(kanjiWords("当社は大連海港物流有限責任公司から部品を仕入れている。\n"), []);
  });

  it("invalid: 固有名詞の無い連なりは、法人格で閉じても数える", () => {
    assert.deepEqual(kanjiWords("当社は精密機械部品製造有限公司を設立した。\n"), ["精密機械部品製造有限公司"]);
  });
});
