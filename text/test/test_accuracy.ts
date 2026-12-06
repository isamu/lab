import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { accuracyOf, isAccuracy, percentOf, precisionOf, tableOf, type AccuracyCounts } from "../site/src/lib/accuracy.ts";

// 精度のページの数字は、chaff-corpus の実行スクリプトが出す Markdown の報告から作る（scripts/accuracy.ts）。

const HEADER =
  "| genre | correct kept | correct lost | false positive still | false positive gone | missed still | missed found | to judge | new | precision |";
const ALIGN = "| :-- | --: | --: | --: | --: | --: | --: | --: | --: | --: |";

const REPORT = [
  "# chaff-corpus: chaffjs 9.9.9, 3 documents",
  "",
  "## Not run",
  "",
  "- `doc-c`: the fetched text's sha256 does not match",
  "",
  "## By rule",
  "",
  HEADER.replace("genre", "rule"),
  ALIGN,
  "| total-mismatch | 5 | 0 | 1 | 0 | 2 | 0 | 0 | 0 | 83.3% |",
  "| **all** | 5 | 0 | 1 | 0 | 2 | 0 | 0 | 0 | 83.3% |",
  "",
  "## By genre",
  "",
  HEADER,
  ALIGN,
  "| business/report | 4 | 0 | 1 | 0 | 2 | 0 | 3 | 1 | 80.0% |",
  "| legal/contract | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 100.0% |",
  "| **all** | 5 | 1 | 1 | 0 | 2 | 0 | 3 | 1 | 83.3% |",
  "",
  "## By origin",
  "",
  HEADER.replace("genre", "origin"),
  ALIGN,
  "| ai | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100.0% |",
  "| human | 4 | 1 | 1 | 0 | 2 | 0 | 3 | 1 | 80.0% |",
  "| **all** | 5 | 1 | 1 | 0 | 2 | 0 | 3 | 1 | 83.3% |",
  "",
].join("\n");

const SOURCE = { command: "node scripts/run.ts --chaff <lab>/text --jobs 3", labCommit: "a".repeat(40), corpusCommit: "b".repeat(40), measured: "2026-01-02" };

const counts = (correct: number, falsePositive: number): AccuracyCounts => ({ key: "k", correct, correctLost: 0, falsePositive, missed: 0, toJudge: 0 });

describe("accuracyOf", () => {
  it("見出しから版と文書の数、ジャンルの表と all の行を読む", () => {
    const accuracy = accuracyOf(REPORT, SOURCE);
    assert.equal(accuracy.chaffjs, "9.9.9");
    assert.equal(accuracy.documents, 3);
    assert.equal(accuracy.notRun, 1);
    assert.deepEqual(accuracy.all, { key: "all", correct: 5, correctLost: 1, falsePositive: 1, missed: 2, toJudge: 3 });
    assert.deepEqual(
      accuracy.genres.map((row) => row.key),
      ["business/report", "legal/contract"],
    );
    assert.deepEqual(
      accuracy.origins.map((row) => row.key),
      ["ai", "human"],
    );
    assert.equal(accuracy.labCommit, SOURCE.labCommit);
  });

  it("ルールの表をジャンルの表と取り違えない", () => {
    assert.deepEqual(
      tableOf(REPORT, "By rule").map((row) => row.key),
      ["total-mismatch", "**all**"],
    );
  });

  it("出自の表と読めなかった文書が無い報告も読む", () => {
    const plain = REPORT.split("## By origin")[0]?.replace(/## Not run\n\n- `doc-c`: [^\n]*\n\n/u, "") ?? "";
    const accuracy = accuracyOf(plain, SOURCE);
    assert.deepEqual(accuracy.origins, []);
    assert.equal(accuracy.notRun, 0);
  });

  it("報告でないものは止める", () => {
    ["", "# something else\n", REPORT.replace(/^# .*$/mu, "# notes")].forEach((report) => assert.throws(() => accuracyOf(report, SOURCE)));
  });

  it("数でない欄は止める", () => {
    assert.throws(() => accuracyOf(REPORT.replace("| legal/contract | 1 |", "| legal/contract | x |"), SOURCE), /correct kept/u);
  });

  it("書き出したものは isAccuracy が受け取る", () => {
    assert.equal(isAccuracy(JSON.parse(JSON.stringify(accuracyOf(REPORT, SOURCE)))), true);
  });
});

describe("precisionOf", () => {
  it("正しい ÷（正しい + 誤検出）", () => {
    assert.equal(precisionOf(counts(4, 1)), 0.8);
    assert.equal(precisionOf(counts(3, 0)), 1);
    assert.equal(precisionOf(counts(0, 2)), 0);
  });

  it("判定した指摘が無ければ決めない", () => {
    assert.equal(precisionOf(counts(0, 0)), undefined);
    assert.equal(percentOf(undefined), "–");
  });

  it("小数第一位までの百分率で書く", () => {
    assert.equal(percentOf(5 / 6), "83.3%");
    assert.equal(percentOf(1), "100.0%");
  });
});

describe("isAccuracy", () => {
  const good = accuracyOf(REPORT, SOURCE);
  it("欠けたもの、型の違うものは受け取らない", () => {
    [null, undefined, 1, "x", [], {}, { ...good, documents: "3" }, { ...good, all: { ...good.all, correct: 1.5 } }, { ...good, genres: [{}] }].forEach(
      (value) => assert.equal(isAccuracy(value), false),
    );
  });
});
