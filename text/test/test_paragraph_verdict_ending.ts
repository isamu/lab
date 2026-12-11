import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { closingPhraseIn } from "../packages/chaff/src/detectors/closing-share.ts";
import { paragraphClosers } from "../packages/chaff/src/detectors/paragraph-verdict-ending.ts";
import { tokenizedLexicons } from "../packages/chaff/src/lexicon-tokens.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import type { LanguageAdapter, Level } from "../packages/chaff/src/plugin.ts";

// paragraph-verdict-ending: most paragraphs close on a bare evaluation (重要です, 欠かせません, is essential). The word
// alone is ordinary; nearly every paragraph closing on it is the shape. Self-written samples.

const RULE = "paragraph-verdict-ending";

before(async () => {
  await en.prepare?.({ pos: true });
  await ja.prepare?.({ pos: true });
});

const findings = (source: string, adapter: LanguageAdapter, level?: Level, genre = "blog/essay") =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), level === undefined ? {} : { [RULE]: level }, true, genre).findings.filter(
    (finding) => finding.rule === RULE,
  );

const sentenceOf = (adapter: LanguageAdapter, text: string) => {
  const sentence = buildDocument("t.md", text, adapter).sentences[0];
  assert.ok(sentence !== undefined);
  return sentence;
};

const lexiconOf = (adapter: LanguageAdapter) => tokenizedLexicons(adapter.lexicons, adapter)[RULE] ?? [];

const paragraphs = (closings: readonly string[]): string =>
  ["# 会議の進め方", "", ...closings.flatMap((closing, index) => [`会議は週に${String(index + 1)}回あります。${closing}`, ""])].join("\n");

const paragraphsEn = (closings: readonly string[]): string =>
  ["# Meetings", "", ...closings.flatMap((closing, index) => [`The team meets ${String(index + 2)} times a week. ${closing}`, ""])].join("\n");

const VERDICTS = [
  "議題を先に送ることが重要です。",
  "時間を守ることが大切です。",
  "記録は欠かせません。",
  "人数を絞ることが不可欠です。",
  "それが信頼につながります。",
];
const FACTS = ["議題は前日に送ります。", "終わりは五時です。", "記録は田中さんが書きます。", "参加は六人までです。", "会議室は三階です。"];

describe("closingPhraseIn on the verdict lexicon", () => {
  const verdicts: ReadonlyArray<readonly [LanguageAdapter, string]> = [
    [ja, "議題を先に送ることが重要です。"],
    [ja, "時間を守ることが何より大切です。"],
    [ja, "記録は欠かせません。"],
    [ja, "人数を絞ることが不可欠です。"],
    [ja, "それが信頼につながります。"],
    [ja, "流れを押さえることで、理解が深まります。"],
    [ja, "準備こそが重要なのです。"],
    [en, "Sending the agenda first is essential."],
    [en, "Keeping to time is crucial."],
  ];
  verdicts.forEach(([adapter, text]) => {
    it(`finds 「${text}」`, () => assert.notEqual(closingPhraseIn(sentenceOf(adapter, text), lexiconOf(adapter)), undefined));
  });

  const plain: ReadonlyArray<readonly [LanguageAdapter, string]> = [
    [ja, "議題は前日に送ります。"],
    [ja, "重要ですか、と聞かれました。"],
    [ja, "重要な点を三つ書きます。"],
    [ja, "大切ですね、と言われた。"],
    [en, "Is it essential?"],
    [en, "The essential parts are listed below."],
  ];
  plain.forEach(([adapter, text]) => {
    it(`does not find 「${text}」`, () => assert.equal(closingPhraseIn(sentenceOf(adapter, text), lexiconOf(adapter)), undefined));
  });
});

describe("paragraphClosers", () => {
  it("takes the last sentence of every paragraph", () => {
    const doc = buildDocument("t.md", "# 題\n\n最初です。次です。\n\n二つ目です。\n\n- 項目です。\n", ja);
    assert.deepEqual(
      paragraphClosers(doc).map((sentence) => sentence.text.trim()),
      ["次です。", "二つ目です。"],
    );
  });

  it("gives nothing for an empty document", () => assert.deepEqual(paragraphClosers(buildDocument("t.md", "", ja)), []));
});

describe(RULE, () => {
  it("reports every verdict closing when nearly every paragraph closes on one", () => {
    const found = findings(paragraphs(VERDICTS), ja);
    assert.equal(found.length, 5);
    assert.equal(found[0]?.values?.["share"], 100);
  });

  it("reports an English document whose paragraphs close on a bare verdict", () => {
    const closings = [
      "Sending the agenda first is essential.",
      "Keeping to time is crucial.",
      "Notes are vital.",
      "A short list is key.",
      "Trust is essential.",
    ];
    assert.equal(findings(paragraphsEn(closings), en).length, 5);
  });

  it("does not report the verdict word when it does not close the paragraph", () => {
    const middle = VERDICTS.map((verdict, index) => `${verdict}${FACTS[index] ?? ""}`);
    assert.deepEqual(findings(paragraphs(middle), ja), []);
  });

  it("does not report a share below the limit", () => {
    assert.deepEqual(findings(paragraphs([...VERDICTS.slice(0, 2), ...FACTS]), ja), []);
  });

  it("does not measure a document with fewer paragraphs than min_paragraphs", () => {
    assert.deepEqual(findings(paragraphs(VERDICTS.slice(0, 3)), ja), []);
  });

  it("does not count verdicts inside a list", () => {
    const list = ["# 会議の進め方", "", ...VERDICTS.map((verdict) => `- ${verdict}`), "", ...FACTS.flatMap((fact) => [fact, ""])].join("\n");
    assert.deepEqual(findings(list, ja), []);
  });
});
