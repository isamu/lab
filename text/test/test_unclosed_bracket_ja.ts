import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter } from "../packages/lang-ja/src/index.ts";
import { unmarkUnclosedJapaneseBrackets } from "../packages/lang-ja/src/unclosed-japanese-bracket.ts";

// 閉じない開き括弧の後ろの文が、段落の終わりまで一文につながっていた。
// 法令の文は会社法から（著作権法 13 条により権利の目的とならない）。ほかは自作の文。

const textsOf = (source: string): string[] => adapter.segment(source).sentences.map((sentence) => sentence.text);

const STATUTE = [
  "第三百六十八条第一項中「各取締役」とあるのは「各清算人」と、同条第二項中「取締役（」とあるのは「清算人（」と読み替えるものとする。",
  "５　第三百六十九条の規定は、清算人会設置会社における清算人会の決議について準用する。",
  "６　第三百七十二条第一項の規定は、清算人会への報告について準用する。この場合において、「取締役（」とあるのは「清算人（」と読み替えるものとする。",
];

describe("閉じない開き括弧", () => {
  it("読み替え規定の引用の中の開き括弧で、後ろの項まで一文にしない", () => {
    assert.deepEqual(textsOf(STATUTE.join("\n")), [
      STATUTE[0],
      STATUTE[1],
      "６　第三百七十二条第一項の規定は、清算人会への報告について準用する。",
      "この場合において、「取締役（」とあるのは「清算人（」と読み替えるものとする。",
    ]);
  });

  it("閉じ忘れた全角・半角・隅付きの括弧の後ろで、文を切る", () => {
    assert.deepEqual(textsOf("支払方法を変える場合（カードから現金へ。払い過ぎたときは連絡する。窓口は平日に開く。"), [
      "支払方法を変える場合（カードから現金へ。",
      "払い過ぎたときは連絡する。",
      "窓口は平日に開く。",
    ]);
    assert.deepEqual(textsOf("支払方法を変える場合(カードから現金へ。払い過ぎたときは連絡する。"), [
      "支払方法を変える場合(カードから現金へ。",
      "払い過ぎたときは連絡する。",
    ]);
    assert.deepEqual(textsOf("【注意 入口は北側にある。南側は工事中である。"), ["【注意 入口は北側にある。", "南側は工事中である。"]);
  });

  it("閉じる括弧の組と、括弧の中の句点は前と同じ", () => {
    assert.deepEqual(textsOf("これを定める（以下「規程」という。）。次に進む。"), ["これを定める（以下「規程」という。）。", "次に進む。"]);
    assert.deepEqual(textsOf("前の会合（三月。四月は休み。）の続き。次に進む。"), ["前の会合（三月。四月は休み。）の続き。", "次に進む。"]);
  });

  it("閉じない鍵括弧は前と同じくつなぐ（段落をまたぐ会話は次の段落で閉じる）", () => {
    const source = "「明日は雨だと聞いた。傘を持って行こう。";
    assert.deepEqual(textsOf(source), [source]);
  });

  it("文の span は元の文字列のまま", () => {
    const source = "支払方法（カードから現金へ。\n払い過ぎたときは連絡する。";
    adapter.segment(source).sentences.forEach((sentence) => assert.equal(source.slice(sentence.span.start, sentence.span.end), sentence.text));
  });

  it("最後の閉じより後の開きだけを替え、長さは変えない", () => {
    assert.equal(unmarkUnclosedJapaneseBrackets("あ（い）う（え。お"), "あ（い）う-え。お");
    assert.equal(unmarkUnclosedJapaneseBrackets("あ（い（う）え。お"), "あ（い（う）え。お");
    assert.equal(unmarkUnclosedJapaneseBrackets("あ（い【う。え(お"), "あ-い-う。え-お");
    assert.equal(unmarkUnclosedJapaneseBrackets("「あ。い"), "「あ。い");
    assert.equal(unmarkUnclosedJapaneseBrackets("あ）い。う"), "あ）い。う");
    assert.equal(unmarkUnclosedJapaneseBrackets(""), "");
    assert.equal(unmarkUnclosedJapaneseBrackets("（（"), "--");
  });
});
