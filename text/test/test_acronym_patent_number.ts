import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { lexiconNotationOf } from "../packages/chaff/src/detectors/acronym-context.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// 特許の番号の前に置く特許庁の符号（EP 63,879）は、番号の一部で略語ではない。例文は自作。
// 特許明細書が先行技術を EP と番号で引き、EP が説明の無い略語として報告されていた。

/** 符号だけを語彙表に置いたときの、略語から外れる範囲の文字列。 */
const spansIn = (text: string, adapter: LanguageAdapter = en): string[] =>
  lexiconNotationOf((id) => (id === "patent-office" ? (adapter.lexicons[id] ?? []).map((entry) => entry.pattern) : []))(text).map((span) =>
    text.slice(span.start, span.end),
  );

describe("特許庁の符号", () => {
  [
    ["桁区切りの番号", "as described in EP 63,879 to Smith", ["EP 63,879"]],
    ["7 桁の桁区切り", "see GB 2,034,323.", ["GB 2,034,323"]],
    ["年と番号をスラッシュで繋ぐ", "published as WO 90/01234 and WO 2004/012345", ["WO 90/01234", "WO 2004/012345"]],
    ["区切りの無い番号", "see JP 2011056072", ["JP 2011056072"]],
    ["空白で区切った番号", "see EP 0 063 879 for details", ["EP 0 063 879"]],
    ["ハイフンで繋ぐ", "see DE-3001234", ["DE-3001234"]],
  ].forEach(([form, text, spans]) => {
    it(`valid: ${String(form)}`, () => assert.deepEqual(spansIn(String(text)), spans));
  });

  [
    ["番号が無い", "The EP team and the WO desk"],
    ["短い番号", "EP 12 and GB 1,234"],
    ["区切りの無い 5 桁（郵便番号と同じ形）", "Sacramento, CA 95814 and JP 12345"],
    ["番号の後ろに文字が続く", "EP 63879A and WO 90/01234x"],
    ["語の一部", "XEP 63,879 and EPO 63,879"],
    ["小文字", "ep 63,879"],
    ["語彙表に無い符号", "XY 63,879"],
  ].forEach(([form, text]) => {
    it(`invalid: ${String(form)}`, () => assert.deepEqual(spansIn(String(text)), []));
  });

  it("異常な入力: 空文字、符号だけ", () => {
    assert.deepEqual(spansIn(""), []);
    assert.deepEqual(spansIn("EP"), []);
  });
});

describe("undefined-acronym と特許の番号", () => {
  it("en: 特許の番号の前の EP は数えず、説明の無い HPLC は数える", () => {
    assert.deepEqual(reportedAcronyms(en, "Probes were labelled as described in EP 63,879 to Smith and run on an HPLC column.\n", "legal/patent"), ["HPLC"]);
  });

  it("en: 番号の無い EP は数える", () => {
    assert.deepEqual(reportedAcronyms(en, "The EP was filed late.\n", "legal/patent"), ["EP"]);
  });

  it("ja: 特許の番号の前の WO は数えず、SRE は数える", () => {
    assert.deepEqual(reportedAcronyms(ja, "先行技術は WO 2004/012345 に書かれています。SREも見ます。\n"), ["SRE"]);
  });
});
