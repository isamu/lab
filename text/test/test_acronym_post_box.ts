import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { lexiconNotationOf } from "../packages/chaff/src/detectors/acronym-context.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// 所在地で私書箱の番号の前に置く札（POB 533）は、所在地の部品で略語ではない。例文は自作。
// 契約書の当事者の所在地（…, POB 533, Yokneam …）で、POB が説明の無い略語として報告されていた。

/** 札だけを語彙表に置いたときの、略語から外れる範囲の文字列。 */
const spansIn = (text: string, adapter: LanguageAdapter = en): string[] =>
  lexiconNotationOf((id) => (id === "post-box-label" ? (adapter.lexicons[id] ?? []).map((entry) => entry.pattern) : []))(text).map((span) =>
    text.slice(span.start, span.end),
  );

describe("私書箱の札", () => {
  [
    ["番号の前", "Main Building, Haifa, POB 123, Haifa 31000, Israel", ["POB 123"]],
    ["点の付いた札", "POB. 45, Tel Aviv", ["POB. 45"]],
    ["1 桁の番号", "PMB 7, Austin", ["PMB 7"]],
    ["空白の無い番号", "POB123", ["POB123"]],
    ["文の終わり", "Write to POB 9.", ["POB 9"]],
  ].forEach(([form, text, spans]) => {
    it(`valid: ${String(form)}`, () => assert.deepEqual(spansIn(String(text)), spans));
  });

  [
    ["番号が無い（place of birth）", "Enter your POB and DOB."],
    ["番号の後ろに文字が続く", "POB 12A and PMB 3rd"],
    ["語の一部", "XPOB 12 and POBS 12"],
    ["小文字", "pob 12"],
  ].forEach(([form, text]) => {
    it(`invalid: ${String(form)}`, () => assert.deepEqual(spansIn(String(text)), []));
  });

  it("異常な入力: 空文字、札だけ", () => {
    assert.deepEqual(spansIn(""), []);
    assert.deepEqual(spansIn("POB"), []);
  });
});

describe("undefined-acronym と私書箱の札", () => {
  it("en: 私書箱の POB は数えず、説明の無い ERP は数える", () => {
    assert.deepEqual(reportedAcronyms(en, "Acme Ltd., Main Building, Haifa, POB 123, Haifa 31000, Israel, runs the ERP.\n", "legal/contract"), ["ERP"]);
  });

  it("en: 番号の無い POB は数える", () => {
    assert.deepEqual(reportedAcronyms(en, "Enter your POB on the form.\n", "legal/contract"), ["POB"]);
  });

  it("ja: 私書箱の POB は数えず、SRE は数える", () => {
    assert.deepEqual(reportedAcronyms(ja, "所在地は Haifa, POB 123, Israel です。SREも見ます。\n"), ["SRE"]);
  });
});
