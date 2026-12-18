import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// repeated-sentence-ending: 行が落ちて一段落になった項目と表の行をまたいだ文末の連なりは、書き手の文の連なりではない。例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const countOf = (source: string): number => namedRuleRun("repeated-sentence-ending", `${source}\n`, ja, "a.txt", "business/report", "normal").findings.length;

const PLAIN = "当社は青果を扱っております。店は三つ持っております。";

describe("repeated-sentence-ending: 項目をまたぐ連なり", () => {
  it("丸括弧の見出し、「・」の見出し、リーダーの見出しで始まる文は、新しい項目", () => {
    assert.equal(countOf(`${PLAIN}（配送の体制について）\u3000荷物は自社の車で運んでおります。`), 0);
    assert.equal(countOf(`${PLAIN}・配送に関する事項\u3000荷物は自社の車で運んでおります。`), 0);
    assert.equal(countOf(`${PLAIN}b 2020年４月１日より後に借りた車と、前から持つ車……自社で整備しております。`), 0);
  });

  it("番号の括弧は見出しではなく、論点を数えるだけのことがあるので、続きと見る", () => {
    assert.equal(countOf(`${PLAIN}（2）荷物は自社の車で運んでおります。`), 1);
  });

  it("どの文も番号を付けた注なら、続きと見ない", () => {
    assert.equal(countOf("１．平均は単純な平均であります。２．人数は年度末の人数であります。３．金額は税込みの金額であります。"), 0);
    assert.equal(countOf("平均は単純な平均であります。２．人数は年度末の人数であります。３．金額は税込みの金額であります。"), 1);
  });

  it("項目の中だけで上限を超える連なりは、前の項目の文も含めて今までどおり指す", () => {
    assert.equal(
      countOf(`${PLAIN}（配送の体制について）\u3000荷物は車で運んでおります。車は五台持っております。運転手は八人おります。夜も走っております。`),
      1,
    );
  });
});

describe("repeated-sentence-ending: 表の行をまたぐ連なり", () => {
  it("空白で間を空けた升、括弧の数字を添えた数の升、単位で閉じる見出しの升は、表の行", () => {
    assert.equal(countOf(`建物\u3000\u3000\u3000\u300015年 車両\u3000\u3000\u3000\u3000６年 償却は定額法によっております。${PLAIN}`), 0);
    assert.equal(countOf(`青果部 1,204 ［79］鮮魚部\u3000229 ［33］合計 1,433 ［112］人数は年度末の数としております。${PLAIN}`), 0);
    assert.equal(countOf(`従業員数（人）平均年齢（歳）平均勤続年数（年）人数は年度末の数としております。${PLAIN}`), 0);
  });

  it("文の頭の字下げと、文の中の箇条の前の空白は、表の升ではない", () => {
    assert.equal(countOf(`\u3000\u3000\u3000\u3000当社は野菜も扱っております。${PLAIN}`), 1);
    assert.equal(countOf(`取り扱う品は次のとおりで、\u3000\u3000\u3000・野菜\u3000\u3000\u3000・果物を主に売っております。${PLAIN}`), 1);
  });
});
