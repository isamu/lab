import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// orthographic-variant (ja): かなで書いた慣用句の動詞（裏をかく の かく、掻く）を、読みの同じ別の語（書く）と比べない。例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, ja).findings;

describe("orthographic-variant: かなで書いた慣用句の「かく」", () => {
  it("「裏をかく」「汗をかく」の「かく」を、「書く」と比べない", () => {
    assert.deepEqual(findingsOf("# 会議\n\n議事録を書く。報告書を書く。相手の裏をかくことができる。\n"), []);
    assert.deepEqual(findingsOf("# 会議\n\n議事録を書く。報告書を書く。暑くて汗をかく。\n"), []);
  });

  it("慣用句どうしのゆれ（裏をかく・裏を掻く）は今までどおり言う", () => {
    assert.equal(findingsOf("# 会議\n\n相手の裏をかく。敵の裏をかく。その裏を掻く。\n").length, 1);
  });

  it("「書く」どうしのゆれは今までどおり言う", () => {
    assert.equal(findingsOf("# 会議\n\n議事録を書く。報告書を書く。手紙をかく。\n").length, 1);
  });
});
