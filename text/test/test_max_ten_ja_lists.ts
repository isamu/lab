import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// max-ten: 番号・注・条の範囲・同じ形の動詞で並べた項目の間の読点は、文を切る読点と数えない。例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string, level: "strict" | "normal" = "normal"): readonly string[] =>
  namedRuleRun("max-ten", source, ja, "a.md", "business/report", level).findings;

const FOUR = "担当者は、年度の初めに、部長の指示を受けて、";
const over = (count: number): string[] => [`一文に読点が ${count} 個あります（4 個まで）`];

describe("max-ten: 文の中で番号を振った項目", () => {
  it("名詞の項目の間の、番号の前の読点は数えない", () => {
    assert.deepEqual(findingsOf(`${FOUR}（１）店頭での販売、（２）倉庫の在庫の確認、（３）帳簿の記入を行う。\n`, "strict"), []);
    assert.deepEqual(findingsOf(`${FOUR}（一）店頭での販売、（二）倉庫の在庫の確認、（三）帳簿の記入を行う。\n`, "strict"), []);
  });

  it("丸数字を付けた引用の間の読点は数えない", () => {
    assert.deepEqual(findingsOf(`${FOUR}①「棚が足りない」、②「札が読めない」、③「床が滑る」という声をまとめる。\n`, "strict"), []);
  });

  it("節の並びは、番号が付いていても数える", () => {
    assert.deepEqual(findingsOf(`${FOUR}（１）棚を動かし、（２）札を付け直し、（３）床を拭く。\n`, "strict"), over(5));
    assert.deepEqual(findingsOf(`${FOUR}（１）棚が動かない場合、（２）札が読めない場合、（３）床が滑る場合に備える。\n`, "strict"), over(5));
  });
});

describe("max-ten: 注の付いた項目と条の並び", () => {
  it("括弧の注が付いた引用の間の読点は数えない。注の中に括弧があってもよい", () => {
    assert.deepEqual(
      findingsOf(`${FOUR}「通常便」（2-1（通常便）参照）、「速達便」（2-2（速達便）参照）、「冷蔵便」（2-3（冷蔵便）参照）を選ぶ。\n`, "strict"),
      [],
    );
    assert.deepEqual(findingsOf(`${FOUR}“Basic”（月に一度だけ届く）、“Plus”（毎週届く）、“Pro”（毎日届く）から選ぶ。\n`, "strict"), []);
  });

  it("番号の前後に空白を入れた条の並びと、条の範囲の後の読点は数えない", () => {
    assert.deepEqual(findingsOf(`${FOUR}第 4 条（配送）、第 8 条（返品）、第 10 条（保証）を読み直す。\n`, "strict"), []);
    assert.deepEqual(findingsOf(`${FOUR}第三条から第五条まで、第七条から第九条まで、第十二条を読み直す。\n`, "strict"), []);
  });

  it("条ではない語の「まで」の後の読点は数える", () => {
    assert.deepEqual(findingsOf(`${FOUR}夕方まで、会議室で、資料を読み直す。\n`, "strict"), over(5));
  });
});

describe("max-ten: 同じ形の一語の動詞の並び", () => {
  it("「たり」の並びと、接続詞で閉じる並びの読点は数えない", () => {
    assert.deepEqual(findingsOf(`${FOUR}棚の数を追加したり、変更したり、削除したり、入れ替えたりする。\n`, "strict"), []);
    assert.deepEqual(findingsOf(`${FOUR}帳簿が追加され、変更され、削除され、または保管されたことを確かめる。\n`, "strict"), []);
  });

  it("接続詞で閉じない動詞の並びは、続く節として数える", () => {
    assert.deepEqual(findingsOf(`${FOUR}帳簿を追加し、変更し、削除し、部長に渡す。\n`, "strict"), over(6));
  });
});
