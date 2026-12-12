import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { hasNumeral, isClaim } from "../packages/chaff/src/detectors/concrete-evidence.ts";
import { isInterviewerLine, tellsFirstHand } from "../packages/chaff/src/detectors/concrete-evidence-voice.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter, Token } from "../packages/chaff/src/plugin.ts";

const RULE = "concrete-evidence-density";

const flaggedIn = (source: string, adapter: LanguageAdapter): string[] =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), { [RULE]: "strict" }, true, "business/report")
    .findings.filter((finding) => finding.rule === RULE)
    .map((finding) => String(finding.values["word"]));

const ABSTRACT_EN = "We value openness. We believe in trust. We act with care.";
const ABSTRACT_JA = "考えかたを述べます。理念を語ります。姿勢を示します。";
const englishWith = (last: string): string => `# Values\n\n## Openness\n\n${ABSTRACT_EN}\n\n## Trust\n\n${ABSTRACT_EN}\n\n## Last\n\n${last}`;
const japaneseWith = (last: string): string => `# 方針\n\n## 公開\n\n${ABSTRACT_JA}\n\n## 信頼\n\n${ABSTRACT_JA}\n\n## 最後\n\n${last}`;
const OTHERS_EN = ["Openness", "Trust"];
const OTHERS_JA = ["公開", "信頼"];

const tokensOf = (text: string, adapter: LanguageAdapter): readonly Token[] =>
  buildDocument("t.md", text, adapter).sentences.flatMap((sentence) => sentence.tokens ?? []);

const NO_ADVICE = { openers: [], endings: [] };

describe("concrete-evidence-density: 書き手が自分で見聞きしたこと", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
    await ja.prepare?.({ pos: true });
  });

  it("valid: 一人称単数の文（I learned, my evenings）は、書き手の見聞きした記録で、裏づけを求める主張ではない", () => {
    const words = ["i", "me", "my"];
    ["I burned the rice twice.", "The soup surprised me.", "It changed my evenings."].forEach((text) =>
      assert.equal(tellsFirstHand(tokensOf(text, en), words), true, text),
    );
  });

  it("invalid: 一人称複数（we, our）や三人称の文は、今までどおり主張", () => {
    const words = ["i", "me", "my"];
    ["We value openness.", "Our team grew.", "The meals were not perfect."].forEach((text) =>
      assert.equal(tellsFirstHand(tokensOf(text, en), words), false, text),
    );
  });

  it("invalid: 私たち・私どもは一人称複数", () => {
    ["私たちは考えます。", "私どもの方針です。"].forEach((text) => assert.equal(tellsFirstHand(tokensOf(text, ja), ["私"]), false, text));
  });

  it("valid: 半分以上が一人称単数の文の節は指摘しない", () => {
    const last = "I stopped following recipes. I noticed that most dishes start the same way. Cooking became a kind of language. I learned to trust the smell.";
    assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN);
  });

  it("invalid: 一人称単数の文が一つ混じるだけの節は、今までどおり指摘する", () => {
    const last = "Digital services will be faster. People expect more. I want to thank our partners. The change will be immense.";
    assert.ok(flaggedIn(englishWith(last), en).includes("Last"));
  });

  it("valid: 日本語の一人称（私は〜と思いました）も同じ", () => {
    const last = "私は最初、断ろうと思いました。私には向いていないと感じたからです。今では仕事が楽しいです。私は続けるつもりです。";
    assert.deepEqual(flaggedIn(japaneseWith(last), ja), OTHERS_JA);
  });
});

describe("concrete-evidence-density: 聞き手の問いに答える節（インタビュー）", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
    await en.prepare?.({ pos: true });
  });

  it("valid: 二つ続くダッシュで始まる問いは、聞き手の行", () => {
    ["――異動はご自身の希望でしたか？", "——How did you start?", "──最初の半年はどうでしたか？"].forEach((text) =>
      assert.equal(isInterviewerLine(text), true, text),
    );
  });

  it("invalid: ダッシュ一つ・問いでない行・途中のダッシュは聞き手の行ではない", () => {
    ["—How did you start?", "――以上です。", "その日は――雨でしたか？"].forEach((text) => assert.equal(isInterviewerLine(text), false, text));
  });

  it("valid: 聞き手の問いのある節は、答える人の話で、指摘しない", () => {
    const last = "――実際にやってみて、どうでしたか？\n\n最初は苦労しました。何もわからなかったので。ただ、話は早いんです。信頼してもらいやすいと感じています。";
    assert.deepEqual(flaggedIn(japaneseWith(last), ja), OTHERS_JA);
  });

  it("invalid: 問いの無い節は、今までどおり指摘する", () => {
    assert.ok(flaggedIn(japaneseWith(ABSTRACT_JA), ja).includes("最後"));
  });
});

describe("concrete-evidence-density: 前置きのあとの指示", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: 前置き（If ..., / In the evening,）や接続詞（Or）のあとが動詞の原形なら指示", () => {
    [
      "If you can't move your desk, close the curtains behind you.",
      "In the evening, put a lamp behind your laptop.",
      "Or call a friend and ask how you look.",
    ].forEach((text) => assert.equal(isClaim({ text, tokens: tokensOf(text, en) }, "en", NO_ADVICE), false, text));
  });

  it("invalid: 前置きのあとに主語があれば述べる文", () => {
    [
      "In the evening, the light fades quickly.",
      "If the camera is low, people look up your nose.",
      "In 2020, costs rose sharply.",
      "And the team kept its promise.",
    ].forEach((text) => assert.equal(isClaim({ text, tokens: tokensOf(text, en) }, "en", NO_ADVICE), true, text));
  });
});

describe("concrete-evidence-density: it is important that", () => {
  it("valid: it is important that は、ことが重要です と同じく、すべきことを述べる", () => {
    const last = "It is important that you brief the customers early. The pivot is a trick. Teams react in different ways. You should plan it ahead.";
    assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN);
  });
});

describe("concrete-evidence-density: ハイフンでつないだ数と単位", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: 綴りの数＋ハイフン＋時間の単位（a five-hour flight）は具体的な数", () => {
    assert.equal(hasNumeral(tokensOf("On a five-hour flight, the noise faded.", en), ["hour"]), true);
  });

  it("invalid: 単位でない語との合成語（two-way, one-on-one）は量ではない", () => {
    ["We make two-way decisions.", "We hold one-on-one meetings."].forEach((text) => assert.equal(hasNumeral(tokensOf(text, en), ["hour"]), false, text));
  });

  it("valid: 節に a five-hour flight があれば指摘しない", () => {
    const last = "On a five-hour flight, the noise faded to a hum. The cushions are soft. The case is sturdy.";
    assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN);
  });
});
