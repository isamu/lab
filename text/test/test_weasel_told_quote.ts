import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { followsToldQuote, quotationStart } from "../packages/chaff/src/detectors/reported-speech.ts";

// weasel-word: その場で相手から言われた言葉を引用して伝える「と言われている」は、名前の無い大勢の説ではない。例文はすべて自作。

const findingsOf = (source: string, adapter = ja): readonly string[] => namedRuleRun("weasel-word", `${source}\n`, adapter, "a.md", "docs/faq").findings;

const CUES = { occasion: ["たら、", "だら、", "ところ、"], besideQuote: ["から", "より", "私は"] };

describe("weasel-word: 言われた場面や言った人を名指す引用", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
    await en.prepare?.({ pos: true });
  });

  it("申し込んだ場面や言った業者を名指した引用のあとは指さない", () => {
    assert.deepEqual(findingsOf("ローンを申し込んだら、「手数料が先に要る」と言われていますが本当ですか。"), []);
    assert.deepEqual(findingsOf("窓口に問い合わせたところ、「書類が足りない」と言われている。"), []);
    assert.deepEqual(findingsOf("業者から「今日中に払えば安くなる」と言われているのですが、払ってよいですか。"), []);
  });

  it("書き手自身が言われた言葉の引用は指さない", () => {
    assert.deepEqual(findingsOf("電話を受けた私は「担当がいないと何もわからないのか」と言われています。"), []);
    assert.deepEqual(findingsOf("弊社も「納期を早めてほしい」と言われている。"), []);
  });

  it("書き手が主語でも、引用でない言い回しや、引用の直前に無い「私は」は指す", () => {
    assert.equal(findingsOf("私は、在宅勤務は生産性を上げると言われていると聞いた。").length, 1);
    assert.equal(findingsOf("私は知らなかったが、「朝食は一日の要だ」と言われている。").length, 1);
  });

  it("名指しの無い引用や、引用の無い言い回しは、これまでどおり指す", () => {
    assert.equal(findingsOf("「朝食は一日の要だ」と言われている。").length, 1);
    assert.equal(findingsOf("在宅勤務は生産性を上げると言われています。").length, 1);
    assert.equal(findingsOf("ローンを申し込んだら、審査は厳しいと言われている。").length, 1);
  });

  it("英語の言い回しは変わらない", () => {
    assert.equal(findingsOf("Many experts say remote work raises output.", en).length, 1);
  });

  it("語や名前の由来を言う節の後ろの「と言われている」は指さない", () => {
    assert.deepEqual(findingsOf("なお、この菓子の名は、二つの町の名から作られた造語であるといわれています。"), []);
    assert.deepEqual(findingsOf("地名の語源は川の古い呼び名だと言われている。"), []);
    // 由来の語が別の節にあるだけなら、これまでどおり指す。
    assert.equal(findingsOf("名前の由来は分からないが、この菓子は体に良いと言われている。").length, 1);
  });

  it("寺や社の起こり（建立、創建、開山）を言う節の後ろの「と言われている」は、言い伝えをぼかす形として指さない", () => {
    assert.deepEqual(findingsOf("この寺は、奈良時代に行基によって建立されたと言われています。"), []);
    assert.deepEqual(findingsOf("神社は、平安時代の初めに創建されたと言われている。"), []);
    assert.deepEqual(findingsOf("山の上の寺は、旅の僧が開山したと言われています。"), []);
    // 起こりの語が別の節にあるだけなら、これまでどおり指す。
    assert.equal(findingsOf("寺は古くに建立されたが、参拝すると病が治ると言われている。").length, 1);
  });

  it("科学の解説が分野の今の見方を言う scientists believe は指さない", () => {
    assert.deepEqual(findingsOf("Scientists believe most of the water is frozen.", en), []);
    assert.equal(findingsOf("Experts believe most of the water is frozen.", en).length, 1);
    // An unnamed share of scientists is still a weasel.
    assert.equal(findingsOf("Some scientists believe most of the water is frozen.", en).length, 1);
    assert.equal(findingsOf("Many scientists believe most of the water is frozen.", en).length, 1);
    assert.equal(findingsOf("A few scientists believe most of the water is frozen.", en).length, 1);
  });

  it("quotationStart: 末尾で閉じる引用の始まり", () => {
    assert.equal(quotationStart("申し込んだら、「先に払え」"), 7);
    assert.equal(quotationStart("彼は「上司は『急げ』と言った」"), 2);
    assert.equal(quotationStart("引用の無い文"), -1);
    assert.equal(quotationStart(""), -1);
    assert.equal(quotationStart("閉じだけ」"), -1);
    assert.equal(quotationStart("申し込んだら、『先に払え」"), -1);
    assert.equal(quotationStart("彼は『上司は「急げ」と言った』"), 2);
  });

  it("followsToldQuote: 引用の前に場面か言った人の目印があるか", () => {
    assert.equal(followsToldQuote("申し込んだら、「先に払え」", CUES), true);
    assert.equal(followsToldQuote("業者から『先に払え』", CUES), true);
    assert.equal(followsToldQuote("「先に払え」", CUES), false);
    assert.equal(followsToldQuote("業者から「先に払え」と聞き、", CUES), false);
    assert.equal(followsToldQuote("申し込んだら、「先に払え」", { occasion: [], besideQuote: [] }), false);
  });
});
