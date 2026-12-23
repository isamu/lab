import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { readMarkdown } from "../packages/chaff/src/markdown-read.ts";
import { extractFacts } from "../packages/chaff/src/compare/extract.ts";
import { outcomeOf, type Outcome } from "../packages/chaff/src/compare/outcome.ts";
import type { Extraction } from "../packages/chaff/src/compare/atom.ts";
import { runCli } from "./cli-run.ts";

// chaff compare on Japanese: forms of one fact that are not a fact lost or added. Every text here is written for the test.

const factsOf = (source: string): Extraction => {
  const doc = buildDocument("a.md", source, ja, { jargon: [], requiredSections: [], names: [] });
  return extractFacts({ doc, root: readMarkdown(doc.source).root, structure: ja.structure, names: [] });
};

const compare = (original: string, rewrite: string): Outcome =>
  outcomeOf({ path: "before.md", extraction: factsOf(original) }, { path: "after.md", extraction: factsOf(rewrite) });

const namesOf = (source: string): string[] =>
  factsOf(source)
    .atoms.filter((atom) => atom.kind === "name")
    .map((atom) => atom.text);

before(async () => {
  await ja.prepare?.({ pos: true });
});

describe("compare: a period with and without 間", () => {
  const same: readonly (readonly [string, string])[] = [
    ["試用は30日です。", "試用は30日間です。"],
    ["保存は5年間です。", "保存は5年です。"],
    ["休みは2週間です。", "休みは2週です。"],
  ];
  same.forEach(([original, rewrite]) => {
    it(`${original} → ${rewrite}`, () => {
      const outcome = compare(original, rewrite);
      assert.equal(outcome.ok, true);
      assert.equal(outcome.reformed.length, 1);
    });
  });

  it("3時 and 3時間 are a time and a length, and another number is another period", () => {
    assert.equal(compare("会議は3時です。", "会議は3時間です。").ok, false);
    assert.equal(compare("試用は30日です。", "試用は14日間です。").ok, false);
  });
});

describe("compare: a piece of a katakana word is not a name", () => {
  it("スマ of スマホ and クラ of クラウド", () => {
    assert.deepEqual(namesOf("最近は散歩のあいだスマホを見ない。"), []);
    assert.deepEqual(namesOf("クラウド会計ソフトを使う。"), []);
  });

  it("a whole katakana name is one", () => {
    assert.deepEqual(namesOf("トヨタの工場へ行く。"), ["トヨタ"]);
  });
});

describe("compare: the report's headings agree with its verdict", () => {
  const files = { "a.md": "# 題\n\n本文は5件です。\n\n## まとめ\n\n以上です。\n", "b.md": "# 題\n\n本文は5件です。\n" };

  it("a heading over allowed changes alone is information", async () => {
    const run = await runCli(files, ["compare", "a.md", "b.md", "--allow-dropped", "heading"], "ja_JP.UTF-8");
    assert.equal(run.code, 0);
    assert.match(run.out, /^i 落ちた事実 1 件/mu);
    assert.doesNotMatch(run.out, /✗/u);
  });

  it("a change that is not allowed is still marked as a failure", async () => {
    const run = await runCli(files, ["compare", "a.md", "b.md"], "ja_JP.UTF-8");
    assert.equal(run.code, 1);
    assert.match(run.out, /^✗ 落ちた事実 1 件/mu);
  });
});
