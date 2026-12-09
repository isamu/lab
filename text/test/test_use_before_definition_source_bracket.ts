import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// use-before-definition: a statute writes a term defined in a later article with a bracket right after it that points to that
// article (臨時計算書類（第九条に規定する臨時計算書類をいう。）). The reader is told where the meaning is set, so it is not an early use.
// Self-written text in the form of a Japanese statute.

const early = (source: string): readonly string[] => namedRuleRun("use-before-definition", source, ja, "a.md").findings;

/** The ideographic space a statute puts after an article number. */
const GAP = "\u3000";
const LATER = `第九条${GAP}株式会社は、決算日の後に、次に掲げるもの（以下「臨時計算書類」という。）を作成することができる。\n`;
const REPORTED = ["「臨時計算書類」を、3 行目の定義より前で使っています"];

describe("use-before-definition: a bracket right after the term that points to where it is defined", () => {
  it("is not an early use", () => {
    assert.deepEqual(early(`第二条${GAP}会計参与は、臨時計算書類（第九条第一項に規定する臨時計算書類をいう。）を作成する。\n\n${LATER}`), []);
    assert.deepEqual(early(`第二条${GAP}会計参与は、臨時計算書類（第九条に定める臨時計算書類をいう。以下同じ。）を作成する。\n\n${LATER}`), []);
  });

  it("leaves the later uses before the definition unreported too, as 以下同じ does", () => {
    const source = `第二条${GAP}会計参与は、臨時計算書類（第九条に規定する臨時計算書類をいう。以下同じ。）を作成する。\n\n第三条${GAP}臨時計算書類を五年間保存する。\n\n${LATER}`;
    assert.deepEqual(early(source), []);
  });

  it("is not an early use where the term ends a longer word the bracket restates", () => {
    const later = `第九条${GAP}発起人は、設立時株主の総会（以下「創立総会」という。）を招集しなければならない。\n`;
    assert.deepEqual(early(`第二条${GAP}取締役は、種類創立総会（第八条に規定する種類創立総会をいう。）において選任する。\n\n${later}`), []);
  });

  it("is still an early use where the bracket does not point to a source of the term", () => {
    assert.deepEqual(early(`第二条${GAP}会計参与は、臨時計算書類（貸借対照表を含む。）を作成する。\n\n${LATER}`), REPORTED);
    assert.deepEqual(early(`第二条${GAP}会計参与は、臨時計算書類（第九条に規定するものに限る。）を作成する。\n\n${LATER}`), REPORTED);
    assert.deepEqual(early(`第二条${GAP}会計参与は、臨時計算書類を作成する（第九条に規定する臨時計算書類をいう。）。\n\n${LATER}`), REPORTED);
  });
});
