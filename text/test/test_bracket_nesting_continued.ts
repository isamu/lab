import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { bracketDepth } from "../packages/chaff/src/sentence-load.ts";
import { withoutCitedTitles } from "../packages/chaff/src/cited-title.ts";

// Brackets a reader does not hold open: a speech reopened at each paragraph, an item number, the quotes of a cited title.
// The speech is the shape of 夏目漱石「硝子戸の中」十一 (public domain); every sentence here is self-written.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("bracket-nesting", source, ja).findings;

describe("bracketDepth: a speech that opens each paragraph with the same bracket", () => {
  it("goes on with the same quotation", () => {
    assert.equal(bracketDepth("「一つ目の話\n「二つ目の話\n「三つ目の話」"), 1);
    assert.equal(bracketDepth("『一つ目の話\n　『二つ目の話\n『三つ目の話』"), 1);
  });

  it("still counts another quotation inside it, and one opened in the middle of a line", () => {
    assert.equal(bracketDepth("「一つ目の話\n「『本』の話（別紙）"), 2);
    assert.equal(bracketDepth("「一つ目の「二つ目の「三つ目の話」」」"), 3);
    assert.equal(bracketDepth("（一つ目の話\n（二つ目の話））"), 2);
  });
});

describe("bracket-nesting: the number of an item", () => {
  it("is not a bracket the reader holds open", () => {
    assert.deepEqual(findingsOf("詳しくは『「第3章 会計の方針（1）基本となる事項」』に書いたとおりです。\n"), []);
  });

  it("leaves an aside with words in it counted", () => {
    assert.equal(findingsOf("詳しくは『「第3章 会計の方針（基本）の事項」』に書いたとおりです。\n").length, 1);
    assert.equal(findingsOf("詳しくは『「第3章 会計の方針（2026）の事項」』に書いたとおりです。\n").length, 1);
  });
});

describe("bracket-nesting: the quotes inside a cited article's title", () => {
  const CITED = "みどり新聞「“「小さな駅」が最も便利に”と「町の会議」の報告書」2026年4月2日，<https://example.com/a>（2026/5/1参照）";

  it("belong to the title", () => {
    assert.deepEqual(findingsOf(`12\u3000${CITED}\n`), []);
  });

  it("count when no date and address follow: the title is then the writer's own words", () => {
    assert.equal(findingsOf("みどり新聞「“「小さな駅」が最も便利に”と「町の会議」の報告書」を読みました。\n").length, 1);
    assert.equal(findingsOf("みどり新聞「“「小さな駅」が最も便利に”と「町の会議」の報告書」2026年4月2日に読みました。\n").length, 1);
  });

  it("are blanked in place, the length kept", () => {
    const blanked = withoutCitedTitles(CITED);
    assert.equal(blanked.length, CITED.length);
    assert.equal(bracketDepth(blanked), 1);
    assert.equal(withoutCitedTitles("「題」だけ"), "「題」だけ");
  });
});
