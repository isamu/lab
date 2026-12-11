import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { sectionClosers } from "../packages/chaff/src/detectors/section-reflection-ending.ts";
import { closingPhraseIn } from "../packages/chaff/src/detectors/closing-share.ts";
import { tokenizedLexicons } from "../packages/chaff/src/lexicon-tokens.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import type { LanguageAdapter, Level } from "../packages/chaff/src/plugin.ts";

// section-reflection-ending: nearly every section closes on a personal reflection (と思います, I think). One is
// ordinary; most sections closing so is the shape. Self-written samples.

const RULE = "section-reflection-ending";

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

const sections = (closings: readonly string[]): string =>
  ["# 題", "", ...closings.flatMap((closing, index) => [`## 節${String(index + 1)}`, "", `駅まで十分ほど歩きます。${closing}`, ""])].join("\n");

const sectionsEn = (closings: readonly string[]): string =>
  ["# Title", "", ...closings.flatMap((closing, index) => [`## Part ${String(index + 1)}`, "", `The walk takes ten minutes. ${closing}`, ""])].join("\n");

describe("closingPhraseIn", () => {
  const reflective: ReadonlyArray<readonly [LanguageAdapter, string]> = [
    [ja, "続けてよかったと思います。"],
    [ja, "その場で課題を伺えたことが大きかったと感じています。"],
    [ja, "準備しておくべきだと考えています。"],
    [ja, "それでも、始めてよかったと心から思っている。"],
    [ja, "いちばん頭がすっきりしている時間かもしれない。"],
    [en, "I think the fresh air is the best part."],
    [en, "That was the right call, I think."],
    [en, "Personally, I would start earlier."],
  ];
  reflective.forEach(([adapter, text]) => {
    it(`finds 「${text}」`, () => assert.notEqual(closingPhraseIn(sentenceOf(adapter, text), lexiconOf(adapter)), undefined));
  });

  const plain: ReadonlyArray<readonly [LanguageAdapter, string]> = [
    [ja, "名刺交換は287件でした。"],
    [ja, "思うところを三つ書きます。"],
    [ja, "と思いますか、と聞かれました。"],
    [ja, ""],
    [en, "We thinks it through."],
    [en, "They think it works."],
    [en, "The team felt it was late."],
  ];
  plain.forEach(([adapter, text]) => {
    it(`does not find 「${text}」`, () => {
      const sentence = buildDocument("t.md", text, adapter).sentences[0];
      assert.equal(sentence === undefined ? undefined : closingPhraseIn(sentence, lexiconOf(adapter)), undefined);
    });
  });

  it("finds nothing with an empty lexicon", () => assert.equal(closingPhraseIn(sentenceOf(ja, "よかったと思います。"), []), undefined));
});

describe("sectionClosers", () => {
  it("takes the last sentence of each section's last paragraph", () => {
    const doc = buildDocument("t.md", "## 一\n\n最初です。\n\n次です。終わりです。\n\n## 二\n\n二つ目です。\n", ja);
    assert.deepEqual(
      sectionClosers(doc).map((sentence) => sentence.text.trim()),
      ["終わりです。", "二つ目です。"],
    );
  });

  it("skips a section with no paragraph", () => {
    const doc = buildDocument("t.md", "# 題\n\n## 一\n\n- 項目\n- 項目\n\n## 二\n\n本文です。\n", ja);
    assert.deepEqual(
      sectionClosers(doc).map((sentence) => sentence.text.trim()),
      ["本文です。"],
    );
  });

  it("gives nothing for an empty document", () => assert.deepEqual(sectionClosers(buildDocument("t.md", "", ja)), []));
});

describe(RULE, () => {
  it("reports every reflective closing when most sections close on one", () => {
    const found = findings(sections(["よかったと思います。", "いい運動になっていると感じています。", "こつかもしれません。", "名刺交換は287件でした。"]), ja);
    assert.equal(found.length, 3);
    assert.equal(found[0]?.values?.["share"], 75);
  });

  it("reports an English document whose sections open their closing with I think", () => {
    const found = findings(sectionsEn(["I think it is the best part.", "I feel it helps.", "I believe it lasts.", "It rained twice."]), en);
    assert.equal(found.length, 3);
  });

  it("does not report one reflective closing among several sections", () => {
    assert.deepEqual(findings(sections(["よかったと思います。", "八千円浮きました。", "六日が雨でした。", "十分かかります。"]), ja), []);
  });

  it("does not report a share below the limit", () => {
    const closings = ["よかったと思います。", "八千円浮きました。", "六日が雨でした。", "十分かかります。", "楽しいと感じています。"];
    assert.deepEqual(findings(sections(closings), ja), []);
    assert.equal(findings(sections(closings), ja, "strict").length, 2);
  });

  it("does not measure a document with fewer sections than min_sections", () => {
    assert.deepEqual(findings(sections(["よかったと思います。", "楽しいと感じています。", "こつかもしれません。"]), ja), []);
  });

  it("does not count a reflection in the middle of a closing paragraph", () => {
    const middle = ["よかったと思います。名刺は十枚でした。", "楽しいと感じています。雨は六日でした。", "こつかもしれません。八千円です。", "十分かかります。"];
    assert.deepEqual(findings(sections(middle), ja), []);
  });

  it("runs at the genre's own level when no level is set", () => {
    const closings = ["よかったと思います。", "楽しいと感じています。", "こつかもしれません。", "大きいと思います。"];
    assert.equal(findings(sections(closings), ja, undefined, "blog/essay").length, 4);
  });
});
