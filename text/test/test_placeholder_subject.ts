import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { BLANK_FIELD, fieldBlankSpans } from "../packages/chaff/src/detectors/field-blank.ts";
import { entriesForGenre } from "../packages/chaff/src/lexicon-genres.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// A blank mark (〇〇) left in a mail's subject line is a template blank the body fills, not an example inside a sentence.

const jaWords = ja.lexicons["placeholder-word"] ?? [];
const letterWords = entriesForGenre(jaWords, "business/email");
const matched = (text: string, words: typeof jaWords): string[] =>
  fieldBlankSpans(
    text,
    words.filter((word) => word.group === BLANK_FIELD),
  ).map((span) => text.slice(span.start, span.end));

before(async () => {
  await ja.prepare?.({ pos: true });
});

describe("fieldBlankSpans: blank marks in a subject line", () => {
  const blanks: readonly (readonly [string, readonly string[], string])[] = [
    ["件名：【ご案内】○○説明会の開催について", ["○○"], "a blank inside the subject's value"],
    ["件名: 〇〇の件", ["〇〇"], "a half-width colon"],
    ["件名　：　△△のお見積もり", ["△△"], "spaces around the colon"],
    ["題名：〇〇工事の完了報告", ["〇〇"], "a title field"],
    ["本文の前置き\n件名：〇〇と△△の件", ["〇〇", "△△"], "two blanks on a later line"],
  ];
  blanks.forEach(([text, expected, label]) => {
    it(`finds ${label}`, () => {
      assert.deepEqual(matched(text, letterWords), expected);
    });
  });

  const notBlanks: readonly (readonly [string, string])[] = [
    ["件名に○○の件と書くと、用件が伝わりません。", "the field named in a sentence, with no colon"],
    ["件名：機械部品の納期について", "a filled subject"],
    ["件名：第○回の打合せ", "one mark is not a name blank"],
    ["本文：○○のご案内", "a field that is not a subject"],
    ["前文 件名：○○の件", "a label that does not open the line"],
  ];
  notBlanks.forEach(([text, label]) => {
    it(`does not find ${label}`, () => {
      assert.deepEqual(matched(text, letterWords), []);
    });
  });

  it("counts a subject's blank only in a business document", () => {
    assert.deepEqual(matched("件名：○○のお知らせ", entriesForGenre(jaWords, "blog/essay")), []);
  });
});

describe("unfilled-placeholder: a subject line the body fills", () => {
  const findingsIn = (source: string, genre: string) =>
    runRules(buildDocument("t.md", source, ja), loadRules("ja"), {}, true, genre).findings.filter((finding) => finding.rule === "unfilled-placeholder");
  const mail = [
    "件名：【お知らせ】○○の発売日変更について",
    "",
    "山川商店　ご担当者様",
    "",
    "新製品「卓上ランプ（型番：TL-30）」の発売日が変わりましたので、お知らせします。",
    "",
  ].join("\n");

  it("reports the subject's blank", () => {
    assert.deepEqual(
      findingsIn(mail, "business/email").map((finding) => finding.line),
      [1],
    );
  });

  it("reports a subject's blank that is also read as a name once", () => {
    const named = mail.replace("○○の発売日変更について", "○○様へのご案内");
    assert.equal(findingsIn(named, "business/email").length, 1);
  });

  it("leaves the filled subject, and the same line outside business documents, alone", () => {
    assert.deepEqual(findingsIn(mail.replace("○○", "卓上ランプ"), "business/email"), []);
    assert.deepEqual(findingsIn(mail, "blog/tech"), []);
  });
});
