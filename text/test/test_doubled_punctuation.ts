import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { doubledMarks } from "../packages/chaff/src/detectors/doubled-punctuation.ts";

// 句読点の重なり（doubled-punctuation）。例文はすべて自作。

const RULE = "doubled-punctuation";

const findingsOf = (source: string, adapter = ja, path = "a.md"): readonly string[] => namedRuleRun(RULE, source, adapter, path).findings;

const runsOf = (text: string): string[] => doubledMarks(text).map((found) => found.run);

describe("doubled-punctuation: 句読点が重なっている", () => {
  it("同じ句点を二つ", () => {
    assert.deepEqual(findingsOf("資料を送ります。。明日届きます。\n"), ["「。。」と句読点が重なっています"]);
  });

  it("英語の文書は英語で言う", () => {
    assert.deepEqual(findingsOf("Send it (i.e.,, today) please.\n", en), ['Punctuation is doubled: ".,,"']);
  });

  it("違う印の重なり（、。 ,. ,,）と、語の後ろの二つの点", () => {
    assert.deepEqual(runsOf("確認します、。次に進みます。a,, b,. c etc.. d"), ["、。", ",,", ",.", ".."]);
  });

  it("三つ以上の同じ印はわざと伸ばした書き方", () => {
    assert.deepEqual(runsOf("えーと。。。 Well... ，，， for...in 文"), []);
  });

  it("伸ばした印のすぐ後ろの一つの印（...。 、、、。 ...,）は文を閉じる印", () => {
    assert.deepEqual(runsOf("メドが立たない...。そうですね、、、。待って。。。、それで.... Well...,"), []);
    assert.deepEqual(findingsOf("成果が出せるメドが立たない...。\n\nそうですね、、、。\n"), []);
  });

  it("読点やセミコロンのすぐ後ろの伸ばした点（,... ;...）は、消えた語の代わりの省略の印", () => {
    assert.deepEqual(runsOf("(a) the fees payable under section 4,...\n(b) the costs of the hearing;...\nsections 3, 4,... 7 or 8"), []);
    assert.deepEqual(findingsOf("The duties are set out in sections 3, 4,... 7 or 8.\n\n(a) the fees payable under section 4,...\n", en), []);
  });

  it("省略の点の前でも、点が二つまでか、前の印が二つ以上なら重なり（,.. ,,... .,...）", () => {
    assert.deepEqual(runsOf("a,.. b,,... c.,... d"), [",..", ",,...", ".,..."]);
  });

  it("伸ばした印の後ろでも、閉じる印が二つ以上か、伸ばしが二つまでなら重なり", () => {
    assert.deepEqual(runsOf("立たない...。。 ね、、。 a..。"), ["...。。", "、、。", "..。"]);
  });

  it("略語の点の後ろの読点とセミコロン、次の語の頭の点", () => {
    assert.deepEqual(runsOf("e.g., etc.; Inc., すでに、.NET を入れ、.well-known に置く"), []);
  });

  it("節の番号（5.1）の後ろの点と読点は、略語の点ではなく重なり", () => {
    assert.deepEqual(runsOf("as set out in section 5.1., above, and in 12.3.; and"), [".,", ".;"]);
    assert.deepEqual(runsOf("in 2005., p. 166., No. 5., (1., ①"), []);
  });

  it("範囲と道のり（1..10、a..b、../）", () => {
    assert.deepEqual(runsOf("1..10 a..b ../docs /..x path/.. up"), []);
  });

  it("コロンと感嘆符は見ない", () => {
    assert.deepEqual(runsOf("std::vector ::1 すごい！！ Really?? Wow!!"), []);
  });

  it("コードの中は数えない", () => {
    assert.deepEqual(findingsOf("`a,,b` と `..` はコードです。\n"), []);
  });

  it("英字の会社の名前の形の点と「，」は名前の一部（INC.、 CO.，LTD.）", () => {
    assert.deepEqual(findingsOf("子会社 AOBA USA INC.、AOBA (THAILAND) CO.，LTD. と ＳＵＮ ＣＯ．，ＬＴＤ．、が販売します。\n"), []);
  });

  it("会社の形の後ろでも、印が二つ重なれば重なり（INC.、。）。形でない語の後ろの点は数える（API.、）", () => {
    assert.deepEqual(findingsOf("子会社 AOBA INC.、。が販売します。\n\n対応は API.、次に進みます。\n"), [
      "「.、。」と句読点が重なっています",
      "「.、」と句読点が重なっています",
    ]);
  });

  it("目次の行の、ページ番号の前の点線（リーダー）は数えない", () => {
    // 米国下院の公聴会記録の目次（米国政府の著作物、パブリックドメイン）。
    const contents = [
      "Whiting, Gen Stephen N. USSF, Commander, U.S. Space Command,.....     6",
      "",
      "Guillot, Gen Gregory M., USAF, Commander, U.S. Northern Command..     7",
      "",
      "Preface.. iv",
    ].join("\n");
    assert.deepEqual(runsOf(contents), []);
    assert.deepEqual(findingsOf(`${contents}\n`, en), []);
  });

  it("点線の後ろがページ番号だけの行でなければ、重なりとして数える", () => {
    assert.deepEqual(runsOf("See Command.. 7 more\nThe total,.. 12 units\nDone.. Then\nNotes.. IV\nNotes.. iiii"), ["..", ",..", "..", "..", ".."]);
    assert.deepEqual(runsOf("Command,,     7"), [",,"]);
  });

  it("点線で欄を揃えた表（配役表）の短い点線は数えない", () => {
    // J. M. Synge, Riders to the Sea (1904) の配役表（パブリックドメイン）。
    const cast = [
      "MAURYA (_an old woman_)......  Honor Lavelle BARTLEY (_her",
      "son_)..........  W. G. Fay CATHLEEN (_her daughter_)....  Sarah Allgood",
      "NORA (_a younger daughter_)..  Emma Vernon MEN AND WOMEN",
    ].join("\n");
    assert.deepEqual(runsOf(cast), []);
    assert.deepEqual(findingsOf(`${cast}\n`, en), []);
  });

  it("揃えの空白の後ろでも、ほかに長い点線の無い段落の「..」は数える", () => {
    assert.deepEqual(runsOf("It was done..  Then we left."), [".."]);
    assert.deepEqual(runsOf("Cast......  Ann\n\nIt was done..  Then we left."), [".."]);
    assert.deepEqual(runsOf("NORA..  Emma\nMAURYA...... Honor"), [".."]);
  });

  it("「。」で終わる書名の後ろの、書誌の区切りの点（SIST02）は数えない", () => {
    assert.deepEqual(runsOf("山田花子. 図書館はなぜ静かなのか？その理由を考えた。. 図書館研究. 2020, 12(3), p. 1-9."), []);
    assert.deepEqual(runsOf("山田花子. 静かな図書館！. 図書館研究. 2020."), []);
  });

  it("書誌でない行の「。.」は重なりとして数える", () => {
    assert.deepEqual(runsOf("資料を送ります。. 明日届きます。"), ["。."]);
    assert.deepEqual(runsOf("山田花子. 静かな図書館。. 本を読む人が増えた。"), ["。."]);
  });

  it("空の文書", () => {
    assert.deepEqual(runsOf(""), []);
  });
});
