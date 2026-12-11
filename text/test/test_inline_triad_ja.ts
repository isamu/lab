import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { triadWordsOf } from "../packages/chaff/src/detectors/inline-triad.ts";
import { japaneseTriads } from "../packages/chaff/src/detectors/inline-triad-ja.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// inline-triad in Japanese: three short adjective / adverb phrases strung on 「、」 alone. Every sentence here is self-written.

const RULE = "inline-triad";

before(async () => {
  await ja.prepare?.({ pos: true });
});

const triadsIn = (text: string): { matched: string; span: string }[] => {
  const doc = buildDocument("t.md", text, ja);
  const words = triadWordsOf(doc.lexicons[RULE] ?? []);
  return doc.sentences.flatMap((sentence) =>
    japaneseTriads(sentence, words).map((triad) => ({ matched: triad.matched, span: sentence.text.slice(triad.start, triad.end) })),
  );
};

const matched = (text: string): string[] => triadsIn(text).map((triad) => triad.matched);

/** Plain sentences with no run of three, so a document reaches the length the rule measures. */
const FILLER = Array.from({ length: 40 }, (_, at) => `第${String(at + 1)}週は、週の計画を一つずつ見直して記録に残しました。`).join("");

const findingsOf = (body: string, genre = "blog/essay"): readonly string[] =>
  namedRuleRun(RULE, `# 記録\n\n${body}\n\n${FILLER}\n`, ja, "a.md", genre).findings;

const TRIADS = [
  "荷物を速く、安く、確実に届けます。",
  "毎日を明るく、楽しく、元気に過ごします。",
  "文章は短く、正しく、丁寧に書きます。",
  "作業をゆっくり、しっかり、きちんと進めます。",
].join("");

describe("japaneseTriads", () => {
  it("finds three adjective or adverb phrases strung on commas", () => {
    assert.deepEqual(matched("荷物を速く、安く、確実に届けます。"), ["速く、安く、確実に"]);
    assert.deepEqual(matched("作業をゆっくり、しっかり、きちんと進めます。"), ["ゆっくり、しっかり、きちんと"]);
    assert.deepEqual(matched("この道具は正確で、速く、安い。"), ["正確で、速く、安い"]);
  });

  it("gives the position of the run in the sentence", () => {
    assert.deepEqual(
      triadsIn("荷物を速く、安く、確実に届けます。").map((triad) => triad.span),
      ["速く、安く、確実に"],
    );
  });

  it("leaves lists of places, names and items", () => {
    assert.deepEqual(matched("東京、大阪、名古屋に店があります。"), []);
    assert.deepEqual(matched("田中、鈴木、佐藤の三人が来ました。"), []);
    assert.deepEqual(matched("りんご、みかん、ぶどうを買いました。"), []);
    assert.deepEqual(matched("駅に、店に、家に寄りました。"), []);
  });

  it("leaves a run joined with a conjunction, and a run of four or more", () => {
    assert.deepEqual(matched("静かに、穏やかに、そして確実に変わります。"), []);
    assert.deepEqual(matched("速く、安く、確実に、丁寧に届けます。"), []);
  });

  it("leaves one word said again", () => {
    assert.deepEqual(matched("よし、よし、よしと言いました。"), []);
    assert.deepEqual(matched("早く、早く、早く来て。"), []);
  });

  it("leaves words that open a sentence rather than an item", () => {
    assert.deepEqual(matched("まず、丁寧に、確実に進めます。"), []);
    assert.deepEqual(matched("また、実際に、正しく動きました。"), []);
  });

  it("gives nothing for an empty sentence or one with no comma", () => {
    assert.deepEqual(matched(""), []);
    assert.deepEqual(matched("荷物を速く届けます。"), []);
  });
});

describe(`${RULE} in Japanese`, () => {
  it("reports a document dense with such runs", () => {
    assert.equal(findingsOf(TRIADS).length, 4);
  });

  it("does not report a single run", () => {
    assert.deepEqual(findingsOf("荷物を速く、安く、確実に届けます。"), []);
  });

  it("does not count lists of nouns", () => {
    assert.deepEqual(findingsOf("東京、大阪、名古屋に店があります。りんご、みかん、ぶどうを買いました。田中、鈴木、佐藤が来ました。"), []);
  });
});
