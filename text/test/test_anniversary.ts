import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ownAnniversaries, type AnniversaryWords } from "../packages/chaff/src/derived/anniversary.ts";

const JA: AnniversaryWords = {
  units: ["周年"],
  suffixes: [],
  leads: [{ pattern: "今年" }, { pattern: "本年" }, { pattern: "おかげさまで" }, { pattern: "当社は" }],
  tails: [],
  nows: ["今年", "本年", "おかげさまで"],
};

const EN: AnniversaryWords = {
  units: ["anniversary"],
  suffixes: ["st", "nd", "rd", "th"],
  leads: [{ pattern: "our" }, { pattern: "celebrates its", group: "sentence" }],
  tails: ["of our founding"],
  nows: ["this year", "today"],
};

/** The whole text is one sentence. Each found anniversary as "written/amount/tie". */
const found = (text: string, words: AnniversaryWords): string[] =>
  ownAnniversaries(text, [{ start: 0, end: text.length }], words).map(
    (anniversary) => `${text.slice(anniversary.start, anniversary.end)}/${String(anniversary.amount)}/${anniversary.tie}`,
  );

describe("ownAnniversaries: the document's own anniversary", () => {
  it("ja: a count of 周年 after a word that makes it the writer's own, in a sentence about now", () => {
    assert.deepEqual(found("今年20周年を迎えます。", JA), ["20周年/20/document"]);
    assert.deepEqual(found("当社は、今年、20周年を迎えます。", JA), ["20周年/20/document"]);
    assert.deepEqual(found("おかげさまで20周年を迎えました。", JA), ["20周年/20/document"]);
  });

  it("ja: full-width digits are read", () => {
    assert.deepEqual(found("今年２０周年を迎えます。", JA), ["２０周年/20/document"]);
  });

  it("en: an ordinal anniversary after our, or tied to our founding", () => {
    assert.deepEqual(found("This year we celebrate our 20th anniversary.", EN), ["20th anniversary/20/document"]);
    assert.deepEqual(found("This year marks the 21st Anniversary of our founding.", EN), ["21st Anniversary/21/document"]);
    assert.deepEqual(found("Acme celebrates its 20th anniversary this year.", EN), ["20th anniversary/20/sentence"]);
  });

  it("en: a number without an ordinal ending is read as well", () => {
    assert.deepEqual(found("Today is our 20 anniversary.", EN), ["20 anniversary/20/document"]);
  });
});

describe("ownAnniversaries: what is left alone", () => {
  it("empty text, no unit, no number", () => {
    assert.deepEqual(found("", JA), []);
    assert.deepEqual(found("今年で20年です。", JA), []);
    assert.deepEqual(found("今年、周年記念の式典を開きます。", JA), []);
    assert.deepEqual(ownAnniversaries("今年20周年", [], JA), []);
  });

  it("a sentence that does not say it is now (a past anniversary)", () => {
    assert.deepEqual(found("当社は20周年を迎えました。", JA), []);
    assert.deepEqual(found("We celebrated our 5th anniversary with a party.", EN), []);
    assert.deepEqual(found("Our todays list names our 5th anniversary.", EN), []);
  });

  it("only the listed words make it the writer's own", () => {
    assert.deepEqual(found("今年は、20周年です。", JA), []);
  });

  it("someone else's anniversary: the number follows another noun or a possessive", () => {
    assert.deepEqual(found("今年は国交正常化50周年です。", JA), []);
    assert.deepEqual(found("今年は取引先の50周年です。", JA), []);
    assert.deepEqual(found("This year we congratulate Beta Corp on its 50th anniversary.", EN), []);
    assert.deepEqual(found("This year marks the 50th anniversary of the treaty.", EN), []);
  });

  it("a rough figure, a range, a part of a larger number, a number written in kanji", () => {
    assert.deepEqual(found("今年約20周年です。", JA), []);
    assert.deepEqual(found("今年10〜20周年です。", JA), []);
    assert.deepEqual(found("This year is our 1,020th anniversary.", EN), []);
    assert.deepEqual(found("This year is our v2.20th anniversary.", EN), []);
    assert.deepEqual(found("今年二十周年を迎えます。", JA), []);
  });

  it("a unit that is the start of a longer word is not the unit", () => {
    assert.deepEqual(found("Today is our 20th anniversarypack.", EN), []);
  });

  it("a sentence with two anniversaries, even one not the writer's own, is left alone", () => {
    assert.deepEqual(found("今年20周年、本年21周年。", JA), []);
    assert.deepEqual(found("今年20周年、本店は30周年を迎えます。", JA), []);
  });

  it("a sentence span past the end of the text reads only the text there", () => {
    const text = "今年20周年";
    assert.deepEqual(
      ownAnniversaries(text, [{ start: 0, end: 100 }], JA).map((anniversary) => anniversary.amount),
      [20],
    );
  });
});
