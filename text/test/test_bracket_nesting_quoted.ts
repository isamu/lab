import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { bracketDepth } from "../packages/chaff/src/sentence-load.ts";

// An opener quoted inside 「」『』 and left open there (a 読み替え clause quoting half a phrase: 「理事（」とあるのは「監事（」) is
// quoted text, not structure: it ends with the quotation. Self-written examples.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("bracket-nesting", source, ja).findings;

const REREADING =
  "第十条の規定の適用については、同条中「理事（」とあるのは「監事（」と、「会員（」とあるのは「社員（」と、「総会（」とあるのは「大会（」と、「役員（」とあるのは「職員（」とする。";

describe("bracketDepth: an opener left open inside a closed quotation", () => {
  it("ends with the quotation, so quotations side by side do not stack", () => {
    assert.equal(bracketDepth("「理事（」とあるのは「監事（」とする。"), 2);
    assert.equal(bracketDepth(REREADING), 2);
    assert.equal(bracketDepth("『規程（第三条』と『規程（第四条』"), 2);
  });

  it("still counts what nests inside the quotation, and outside it", () => {
    assert.equal(bracketDepth("「理事（会長（代表）」とある。"), 3);
    assert.equal(bracketDepth("（注「理事（」とあるのは「監事（」とする。）"), 3);
    assert.equal(bracketDepth("「取締役（前条（第一項）に規定する場合）」とあるのは「清算人（」とする。"), 3);
  });

  it("leaves other closers and an unclosed quotation as they were", () => {
    assert.equal(bracketDepth("（a「b）（c）」"), 3);
    assert.equal(bracketDepth("「理事（会長"), 2);
    assert.equal(bracketDepth("（理事「会長）」"), 2);
  });

  it("does not close over an opener whose closer comes right after the quotation: the two closers were swapped", () => {
    assert.equal(bracketDepth("記号は「-（ハイフン）」、「.（ピリオド」）、「_（下線）」とする。"), 3);
    assert.equal(bracketDepth("「理事（会長」）とある。"), 2);
  });
});

describe("bracket-nesting on a 読み替え clause", () => {
  it("does not report quoted half phrases as deep nesting", () => {
    assert.deepEqual(findingsOf(`${REREADING}\n`), []);
  });

  it("still reports a real deep nesting next to them", () => {
    assert.equal(findingsOf(`「理事（」とあるのは「監事（」とし、費用（出張費（交通費（特急料金を除く）を含む）に限る）は各部の負担とする。\n`).length, 1);
  });
});
