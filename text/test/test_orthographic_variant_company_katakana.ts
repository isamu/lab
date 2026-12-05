import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { companyKatakanaNameSpans } from "../packages/chaff/src/detectors/orthographic-variant-company-name.ts";

// 表記ゆれ（orthographic-variant）: 会社の形（株式会社）の隣に書いた片仮名の名前は、形を付けずに書いた所（社員持株会）でも会社の名前。例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, ja).findings;
const PROSE = "マネジメントを学ぶ。マネジメントを行う。マネジメントが要る。\n\n";

describe("orthographic-variant: 形を付けずに書いた会社の名前", () => {
  it("株式会社の隣に書いた名前は、社員持株会の前でも票にしない", () => {
    assert.deepEqual(findingsOf(`${PROSE}データマネージメント株式会社を設立した。\n\n割当先はデータマネージメント社員持株会である。\n`), []);
  });

  it("形の隣に一度も書かない名前は、本文の語として数える", () => {
    assert.deepEqual(findingsOf(`${PROSE}割当先はデータマネージメント社員持株会である。\n`), [
      "「マネージメント」と書いています（この文書はふつう「マネジメント」と書く語です。4 箇所のうち 1 箇所が違う）",
    ]);
  });

  it("形の隣の片仮名が一語だけなら、その語は本文でも数える", () => {
    assert.deepEqual(findingsOf(`${PROSE}青葉マネージメント株式会社を設立した。\n\n品質のマネージメントを行う。\n`), [
      "「マネージメント」と書いています（この文書はふつう「マネジメント」と書く語です。4 箇所のうち 1 箇所が違う）",
    ]);
  });
});

describe("companyKatakanaNameSpans", () => {
  const NAMES = new Set(["データマネージメント"]);
  const spansIn = (text: string): string[] => companyKatakanaNameSpans(text, NAMES).map((span) => text.slice(span.start, span.end));

  [
    ["形の無い名前", "データマネージメント社員持株会", ["データマネージメント"]],
    ["二度", "データマネージメント、データマネージメント", ["データマネージメント", "データマネージメント"]],
  ].forEach(([form, text, spans]) => {
    it(`valid: ${String(form)}`, () => assert.deepEqual(spansIn(String(text)), spans));
  });

  [
    ["長い片仮名の語の中", "マスターデータマネージメントを行う"],
    ["後ろに片仮名が続く", "データマネージメントシステム"],
    ["名前の無い文", "マネジメントを行う"],
  ].forEach(([form, text]) => {
    it(`invalid: ${String(form)}`, () => assert.deepEqual(spansIn(String(text)), []));
  });

  it("名前が無ければ何も無い", () => {
    assert.deepEqual(companyKatakanaNameSpans("データマネージメント", new Set()), []);
  });
});
