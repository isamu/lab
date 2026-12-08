import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { documentFindings, documentFindingsHere, type DocumentRun } from "../scripts/document-findings.ts";

// yarn corpus / bench:ai / planted は文書ごとの実行を子 process に分ける。分けても、一つの process で順に走らせたときと同じ結果が同じ順に返る。

const PLANTED = join(import.meta.dirname, "fixtures", "planted", "academic");

const genreRun = (language: string, version: string): DocumentRun => {
  const file = join(PLANTED, language, `breaks.${version}.md`);
  return { rules: "genre", file, readAs: file, language, genre: "academic/paper" };
};

const RUNS: readonly DocumentRun[] = [
  genreRun("ja", "planted"),
  genreRun("en", "clean"),
  { ...genreRun("en", "planted"), rules: "all" },
  genreRun("ja", "clean"),
  { ...genreRun("ja", "planted"), rules: "structure" },
];

describe("documentFindings", () => {
  it("子 process に分けた結果は、この process で順に走らせた結果と同じで、順も同じ", async () => {
    const here = await documentFindingsHere(RUNS);
    assert.deepEqual(await documentFindings(RUNS), here);
    assert.ok(
      here.some((findings) => findings.length > 0),
      "the planted documents get findings",
    );
  });

  it("読めないファイルは、その名前を挙げて断る", async () => {
    const missing = { ...genreRun("ja", "clean"), file: join(PLANTED, "ja", "missing.md") };
    await assert.rejects(documentFindingsHere([missing]), /cannot read .*missing\.md/u);
    await assert.rejects(documentFindings([missing]), /missing\.md/u);
  });

  it("文書の実行でないものは受け取らない", async () => {
    await assert.rejects(documentFindingsHere([{ rules: "some", file: "x" }]), /document runs/u);
  });
});
