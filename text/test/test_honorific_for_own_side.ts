import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 尊敬語を自分の側の動作に使った形（honorific-for-own-side）。例文は自作。

const RULE = "honorific-for-own-side";

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string, genre = "business/report"): readonly string[] => namedRuleRun(RULE, source, ja, "a.md", genre).findings;

const reported = (sentence: string): boolean => findingsOf(`${sentence}\n`).length > 0;

describe("honorific-for-own-side: 尊敬語を自分の側の動作に使う", () => {
  it("自分（私・弊社）が主語の文の尊敬語", () => {
    assert.deepEqual(findingsOf("私が資料をご覧になりました。\n"), ["「ご覧になる」は尊敬語を自分の側（私）の動作に使っています"]);
    assert.deepEqual(findingsOf("弊社は来週の展示会にいらっしゃいます。\n"), ["「いらっしゃる」は尊敬語を自分の側（弊社）の動作に使っています"]);
    assert.ok(reported("私どもが会場でお待ちになっております。"));
    assert.ok(reported("当社も、その件はご存じです。"));
  });

  it("「弊社の」「私の」の後ろの、自分の側の人が主語の文", () => {
    assert.deepEqual(findingsOf("弊社の担当者が明日お越しになります。\n"), ["「お越しになる」は尊敬語を自分の側（弊社の担当者）の動作に使っています"]);
    assert.ok(reported("当社の社長がそうおっしゃいました。"));
    assert.ok(reported("私の母が昼食を召し上がりました。"));
    assert.ok(reported("弊社の山田がそうおっしゃいました。"));
  });

  it("相手の動作の尊敬語は言わない", () => {
    [
      "お客様が資料をご覧になりました。",
      "部長がそうおっしゃいました。",
      "私はお客様がおっしゃることを聞きます。",
      "弊社の顧客がいらっしゃいます。",
      "私の先生がおっしゃいました。",
    ].forEach((sentence) => assert.ok(!reported(sentence), sentence));
  });

  it("自分の側の謙譲語は言わない", () => {
    ["私が資料を拝見しました。", "弊社の担当者が明日伺います。", "私どもが会場でお待ちしております。"].forEach((sentence) =>
      assert.ok(!reported(sentence), sentence),
    );
  });

  it("尊敬語の動作の主が後ろの名詞（ご覧になった方）なら言わない", () => {
    [
      "弊社は、製品をご覧になった方にご連絡します。",
      "弊社は、ご存じのとおり、創業五十年です。",
      "当社は、お越しになるお客様のために駐車場を用意しました。",
    ].forEach((sentence) => assert.ok(!reported(sentence), sentence));
  });

  it("自分の動作の後で主語の無い句に移ったら言わない", () => {
    ["私が説明しますので、ご覧になりながらお聞きください。", "弊社が資料を送りますので、お手すきの際にご覧になってください。"].forEach((sentence) =>
      assert.ok(!reported(sentence), sentence),
    );
  });

  it("相手に頼む形（ご覧になっていただく）は言わない", () => {
    assert.ok(!reported("私は、お客様にご覧になっていただきました。"));
  });

  it("挨拶の「いらっしゃいませ」は言わない", () => {
    assert.ok(!reported("私はいらっしゃいませと声をかけました。"));
  });

  it("相手に言った命令の形（なさい、召し上がれ）は言わない", () => {
    assert.ok(!reported("私はもう勝手になさいと言いました。"));
    assert.ok(!reported("私は召し上がれと言った。"));
    assert.ok(reported("私がいらっしゃいます。"));
  });

  it("「」で引いた言葉の中は言わない", () => {
    assert.ok(!reported("「私がおっしゃった」という言い方は誤りです。"));
  });

  it("「お世話になる」は尊敬語でない", () => {
    assert.ok(!reported("私が大変お世話になっております。"));
  });

  it("語彙表の形は、どれも自分が主語の文で当たる", () => {
    const lexicon = ja.lexicons[RULE] ?? [];
    assert.ok(lexicon.length > 0);
    lexicon.forEach((entry) => assert.equal(findingsOf(`私が${entry.pattern}。\n`).length, 1, entry.pattern));
  });
});
