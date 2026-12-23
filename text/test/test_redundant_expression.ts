import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// 重言（redundant-expression）。例文はすべて自作。

const redundant = (source: string, adapter = ja): readonly string[] => namedRuleRun("redundant-expression", `${source}\n`, adapter).findings;

describe("redundant-expression: 重言", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
    await en.prepare?.({ pos: true });
  });

  it("同じ意味の語の重なりを指す。動詞は活用した形にも当たる", () => {
    assert.deepEqual(redundant("一番最初に、手順を確認してください。"), ["「一番最初」は同じ意味の語を重ねています"]);
    assert.deepEqual(redundant("後で後悔しないように書きます。"), ["「後で後悔」は同じ意味の語を重ねています"]);
    assert.deepEqual(redundant("賛成が過半数を超えた。"), ["「過半数を超える」は同じ意味の語を重ねています"]);
    assert.deepEqual(redundant("返事を返しました。"), ["「返事を返す」は同じ意味の語を重ねています"]);
  });

  it("「明記」に「明確に」を重ねた形を指し、ほかの動詞との組は指さない", () => {
    assert.deepEqual(redundant("料金は契約書に明確に明記します。"), ["「明確に明記」は同じ意味の語を重ねています"]);
    assert.deepEqual(redundant("料金は契約書に明記します。期限を明確に書いてください。範囲を明確にし、明記します。"), []);
  });

  it("重ねていない形と、辞書が一語として載せる慣用は指さない", () => {
    assert.deepEqual(redundant("最初に、手順を確認してください。"), []);
    assert.deepEqual(redundant("排気ガスの量を測ります。"), []);
    assert.deepEqual(redundant("頭が痛いので休みます。"), []);
  });

  it("English pairs, with past forms of the verb pairs", () => {
    assert.deepEqual(redundant("The end result is a shorter build.", en), ['"end result" says the same thing twice']);
    assert.deepEqual(redundant("We reverted back to the old schema.", en), ['"reverted back" says the same thing twice']);
    assert.deepEqual(redundant("Each and every user gets a key.", en), ['"each and every" says the same thing twice']);
  });

  it("a pair whose last word starts a hyphenated compound is not the pair", () => {
    assert.deepEqual(redundant("We count every true fact-check in the sample.", en), []);
    assert.deepEqual(redundant("The end result-oriented plan was dropped.", en), []);
    assert.deepEqual(redundant("It is a true fact - check it.", en), ['"true fact" says the same thing twice']);
    assert.deepEqual(redundant("It is a true fact-", en), ['"true fact" says the same thing twice']);
  });

  it("hereinafter with below says the place twice", () => {
    assert.deepEqual(redundant("The fee (as hereinafter defined below) is due monthly.", en), ['"hereinafter defined below" says the same thing twice']);
    assert.deepEqual(redundant("The terms hereinafter set forth below apply.", en), ['"hereinafter set forth below" says the same thing twice']);
    assert.deepEqual(redundant("The fee (as hereinafter defined) is due monthly. The terms set forth below apply.", en), []);
  });

  it("English idioms that are sometimes needed are left alone", () => {
    assert.deepEqual(redundant("Tell us whether or not you can attend.", en), []);
    assert.deepEqual(redundant("The result is a shorter build.", en), []);
    assert.deepEqual(redundant("Past experience helps.", en), []);
  });

  it("more pairs in both languages, and the single word is left alone", () => {
    assert.deepEqual(redundant("問題はまだ未解決のままだ。"), ["「まだ未解決」は同じ意味の語を重ねています"]);
    assert.deepEqual(redundant("新年明けましておめでとうございます。"), ["「新年明けましておめでとう」は同じ意味の語を重ねています"]);
    assert.deepEqual(redundant("問題は未解決のままだ。明けましておめでとうございます。今、現在の状況を報告します。"), []);
    assert.deepEqual(redundant("We connect together the two services.", en), ['"connect together" says the same thing twice']);
    assert.deepEqual(redundant("It is the exact same report.", en), ['"exact same" says the same thing twice']);
    assert.deepEqual(redundant("We connected the two services. It is the same report. The exact figures are attached.", en), []);
  });

  it("English: a quantity with the same limit before and after it", () => {
    const limited = (phrase: string): string[] => [`"${phrase}" says the same thing twice`];
    assert.deepEqual(redundant("We answer every report within 30 days or less, and post the fix.", en), limited("within 30 days or less"));
    assert.deepEqual(redundant("The repair takes at least another month or more.", en), limited("at least another month or more"));
    assert.deepEqual(redundant("Members must be at least 18 years of age or older.", en), limited("at least 18 years of age or older"));
    assert.deepEqual(redundant("Send at least two or more photos.", en), limited("at least two or more"));
    assert.deepEqual(redundant("No more than 5 guests or fewer may stay.", en), limited("No more than 5 guests or fewer"));
  });

  it("English: a limit on one side, a second quantity, and an opposite limit are not repeats", () => {
    const kept = [
      "We answer every report within 30 days.",
      "Bring 5 photos or fewer.",
      "The data is kept within one or more files.",
      "Each team has at least one lead or more engineers.",
      "The fee is at least 5 percent or more than ten dollars.",
      "Reply within 30 days, or sooner if the law asks for it.",
      "Send at least 3 copies or fewer originals.",
      "Holders of at least 5 shares or more of the preferred stock vote.",
    ];
    assert.deepEqual(
      kept.flatMap((source) => redundant(source, en)),
      [],
    );
  });
});
