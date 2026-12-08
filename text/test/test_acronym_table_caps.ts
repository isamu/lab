import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { isCapitalisedAdjective } from "../packages/lang-en/src/emphasis.ts";

// 表の値を大文字で書いた普通の語は略語ではない。ハイフンで繋いだ語が長い大文字の語と並ぶもの（LOW-MELT PARAFFINS）は大文字の句で、
// 解析器の語彙に無くても辞書が形容詞として知る語（OBLONG）は普通の語。例文はすべて自作。

await en.prepare?.({ pos: true });

const acronymsIn = (body: string): string[] => reportedAcronyms(en, `# Product\n\n${body}\n`).toSorted((left, right) => left.localeCompare(right, "en"));

describe("undefined-acronym: 表の中の大文字の普通の語", () => {
  [
    ["ハイフンで繋いだ語と長い語の 2 語", "Inactive ingredients\n\nLOW-MELT PARAFFINS (CODE: 12AB34)\n\nZINC OXIDE WHITE (CODE: 56CD78)"],
    ["文の中のハイフンの句", "The tablets contain LOW-MELT PARAFFINS as a binder."],
    ["表の値の形容詞", "Shape\n\nOBLONG\n\nColor\n\nwhite"],
    ["文の中の形容詞", "The OBLONG tablet is scored on one side."],
  ].forEach(([form, body]) => {
    it(`数えない: ${String(form)}`, () => assert.deepEqual(acronymsIn(String(body)), []));
  });

  [
    ["ハイフンで繋いだ略語", "The QPV-RT kit is new.", ["QPV-RT"]],
    ["表の値の略語", "Agency\n\nQPVX\n\nColor\n\nwhite", ["QPVX"]],
    ["短い語どうしのハイフン", "The QPV-ZK MODE is set.", ["QPV-ZK"]],
  ].forEach(([form, body, expected]) => {
    it(`数える: ${String(form)}`, () => assert.deepEqual(acronymsIn(String(body)), expected));
  });
});

describe("lang-en: isCapitalisedAdjective", () => {
  const tags: Record<string, readonly string[]> = { nasa: ["NNP"], safe: ["JJ", "NN"] };
  const senses: Record<string, readonly number[]> = { oblong: [25, 0], qpvx: [], nasa: [14], fbi: [14], safe: [0, 4] };
  const tagsOf = (word: string): readonly string[] | undefined => tags[word];
  const sensesOf = (word: string): readonly number[] => senses[word] ?? [];
  [
    ["OBLONG", true],
    ["QPVX", false],
    ["FBI", false],
    ["NASA", false],
    ["SAFE", false],
    ["Oblong", false],
    ["", false],
  ].forEach(([surface, expected]) => {
    it(`${String(surface) || "(空)"} → ${String(expected)}`, () => assert.equal(isCapitalisedAdjective(String(surface), tagsOf, sensesOf), expected));
  });
});
