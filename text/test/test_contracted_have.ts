import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { readsAsPerfect } from "../packages/lang-en/src/contracted-have.ts";

// 's は is にも has にもなる。後ろを見て has の完了形と言えるものだけ、受動から外す。例文はすべて自作。

/** "he/PRP 's/VBZ/be told/VBN me/PRP" の形で書いた列を、解析器の出力と同じ形にする。三つ目は原形。 */
const taggedOf = (source: string): { value: string; pos: string; lemma?: string }[] =>
  source.split(" ").map((triple) => {
    const [value = "", pos = "", lemma] = triple.split("/");
    return lemma === undefined ? { value, pos } : { value, pos, lemma };
  });

const perfect = (source: string): boolean => {
  const tagged = taggedOf(source);
  const be = tagged.findIndex((entry) => entry.lemma === "be");
  return readsAsPerfect(
    tagged,
    be,
    tagged.findIndex((entry, at) => at > be && entry.pos === "VBN"),
  );
};

describe("readsAsPerfect: 's の後の過去分詞が has の完了形か", () => {
  it("'s の後の過去分詞に目的語の代名詞が続けば has", () => {
    assert.equal(perfect("he/PRP 's/VBZ/be told/VBN me/PRP"), true);
    assert.equal(perfect("she/PRP 's/VBZ/be sent/VBN them/PRP the/DT file/NN"), true);
    assert.equal(perfect("he/PRP 's/VBZ/be told/VBN his/PRP$ team/NN"), true);
  });

  it("'s の後が been なら has been", () => {
    assert.equal(perfect("he/PRP 's/VBZ/be been/VBN/be told/VBN"), true);
  });

  it("目的語が続かなければ is の受動のまま", () => {
    assert.equal(perfect("it/PRP 's/VBZ/be fixed/VBN ./."), false);
    assert.equal(perfect("it/PRP 's/VBZ/be given/VBN to/TO every/DT customer/NN"), false);
    assert.equal(perfect("he/PRP 's/VBZ/be told/VBN to/TO wait/VB"), false);
    assert.equal(perfect("it/PRP 's/VBZ/be fixed/VBN"), false);
  });

  it("冠詞が続くものは決めない。He's given a script は is の受動にも読める", () => {
    assert.equal(perfect("he/PRP 's/VBZ/be given/VBN a/DT script/NN"), false);
  });

  it("縮めていない is / was は見ない", () => {
    assert.equal(perfect("he/PRP is/VBZ/be told/VBN me/PRP"), false);
    assert.equal(perfect("it/PRP was/VBD/be sent/VBN them/PRP"), false);
  });

  it("範囲の外や空の列では false", () => {
    assert.equal(readsAsPerfect([], 0, 1), false);
    assert.equal(readsAsPerfect(taggedOf("he/PRP 's/VBZ/be"), 1, 5), false);
    assert.equal(readsAsPerfect(taggedOf("told/VBN me/PRP"), -1, 0), false);
  });
});

describe("agentless-passive（英語）: 's の has", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  const passivesIn = (source: string): string[] =>
    buildDocument("t.md", source, en)
      .sentences.flatMap((sentence) => sentence.tokens ?? [])
      .flatMap((token) => (token.features?.["Voice"] === "Pass" ? [token.surface] : []));

  [
    "From what he's told me, the move went well.",
    "She's sent them the file already.",
    "He's been here since Monday.",
    "The file's been there all week.",
  ].forEach((source) => {
    it(`valid: ${source}`, () => {
      assert.deepEqual(passivesIn(source), []);
    });
  });

  const realPassives: readonly (readonly [string, readonly string[]])[] = [
    ["It's fixed.", ["fixed"]],
    ["He's told to wait.", ["told"]],
    ["He's been told.", ["told"]],
    ["The report was sent to them.", ["sent"]],
  ];

  realPassives.forEach(([source, expected]) => {
    it(`invalid: ${source}`, () => {
      assert.deepEqual(passivesIn(source), expected);
    });
  });
});
