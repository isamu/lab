import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { quotedOpeners } from "../packages/chaff/src/quoted-opener.ts";
import { isOpenKaomoji } from "../packages/chaff/src/detectors/emoticon.ts";

// A 読み替え clause may quote a phrase from its opening bracket on: 「「取締役会」とあるのは「「清算人会」と. The clause is
// 会社法 第四百八十九条第八項 (a statute, public domain); the other sentences are self-written.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (rule: string, source: string): readonly string[] => namedRuleRun(rule, source, ja).findings;

const STATUTE =
  "第三百六十五条第一項中「第三百五十六条」とあるのは「第四百八十二条第四項において準用する第三百五十六条」と、「「取締役会」とあるのは「「清算人会」と、「取締役は」とあるのは「清算人は」と読み替えるものとする。";

describe("quotedOpeners: an opening bracket quoted as the first character of a quotation", () => {
  it("finds the quoted bracket on both sides of the rereading", () => {
    const text = "「「取締役会」とあるのは「「清算人会」と";
    assert.deepEqual([...quotedOpeners(text)], [1, text.indexOf("「「清算") + 1]);
  });

  it("finds none in a nested quotation, or when only one side doubles the bracket", () => {
    assert.deepEqual([...quotedOpeners("「「議題」の案」とあるのは「「日程」の案」と")], []);
    assert.deepEqual([...quotedOpeners("「「議題」とあるのは「日程」と")], []);
    assert.deepEqual([...quotedOpeners("「「議題」と「「日程")], []);
    assert.deepEqual([...quotedOpeners("")], []);
  });
});

describe("the statute clause that quotes an opening bracket", () => {
  it("is not an unclosed bracket, nor deep nesting", () => {
    assert.deepEqual(findingsOf("unbalanced-bracket", `${STATUTE}\n`), []);
    assert.deepEqual(findingsOf("bracket-nesting", `${STATUTE}\n`), []);
  });

  it("leaves a forgotten closer next to it reported", () => {
    assert.deepEqual(findingsOf("unbalanced-bracket", `${STATUTE}\n\n「議題を変えました。\n`), ["「「」が閉じていません"]);
    assert.deepEqual(findingsOf("unbalanced-bracket", "会議の「「議題」を変えました。\n"), ["「「」が閉じていません"]);
  });
});

describe("a kaomoji whose face is never closed", () => {
  it("is not an unclosed bracket", () => {
    assert.deepEqual(findingsOf("unbalanced-bracket", "また忘れてしまいました(^^;（次は気を付けます。）\n"), []);
    assert.deepEqual(findingsOf("unbalanced-bracket", "すみません（＾＾；　明日までに直します。\n"), []);
  });

  it("reads the closed face, a real aside and a caret as before", () => {
    assert.deepEqual(findingsOf("unbalanced-bracket", "ありがとう(^_^)また来ます。\n"), []);
    assert.deepEqual(findingsOf("unbalanced-bracket", "資料(別紙を見てください。\n"), ["「(」が閉じていません"]);
    assert.equal(isOpenKaomoji("(^^)", 0), false);
    assert.equal(isOpenKaomoji("(^2 と ^3", 0), false);
    assert.equal(isOpenKaomoji("(^_^;", 0), true);
    assert.equal(isOpenKaomoji("^^;", 0), false);
  });
});
