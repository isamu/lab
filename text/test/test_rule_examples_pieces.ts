import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { ExampleOutcome } from "../packages/chaff/src/rule-guide.ts";
import { jobsOfPiece, mergedOutcomes, type ExampleJob } from "../scripts/rule-examples-pieces.ts";

const JOB_COUNTS = [0, 1, 2, 5, 17, 60];
const PIECE_COUNTS = [1, 2, 3, 4, 7];

const jobsFor = (count: number): ExampleJob[] =>
  Array.from({ length: count }, (_, index) => ({ rule: `rule-${Math.floor(index / 2)}`, language: index % 2 === 0 ? "ja" : "en" }));

const outcomeOf = (job: ExampleJob): ExampleOutcome => ({ ...job, before: [{ line: 1, column: 1, message: job.rule }], after: [] });

const piecesOf = (jobs: readonly ExampleJob[], pieces: number): ExampleOutcome[][] =>
  Array.from({ length: pieces }, (_, index) => jobsOfPiece(jobs, index + 1, pieces).map(outcomeOf));

describe("jobsOfPiece and mergedOutcomes", () => {
  it("どの数に分けても、組を合わせ直すと一度に走らせたときと同じ並びの結果になり、どの例もちょうど一つの組に入る", () => {
    JOB_COUNTS.forEach((count) =>
      PIECE_COUNTS.forEach((pieces) => {
        const jobs = jobsFor(count);
        const split = piecesOf(jobs, pieces);
        assert.equal(split.flat().length, jobs.length, `${count} jobs, ${pieces} pieces`);
        assert.deepEqual(mergedOutcomes(jobs, split), jobs.map(outcomeOf), `${count} jobs, ${pieces} pieces`);
      }),
    );
  });

  it("組を渡す順が違っても、合わせた結果の並びは同じ", () => {
    const jobs = jobsFor(17);
    assert.deepEqual(mergedOutcomes(jobs, piecesOf(jobs, 3).toReversed()), jobs.map(outcomeOf));
  });

  it("一つに分けるなら全部、元の順のまま", () => {
    const jobs = jobsFor(5);
    assert.deepEqual(jobsOfPiece(jobs, 1, 1), jobs);
  });

  it("結果の無い例、二つの組にある例、rule の側に無い例は止まる", () => {
    const jobs = jobsFor(4);
    const [first, ...others] = piecesOf(jobs, 2);
    assert.throws(() => mergedOutcomes(jobs, others), /no outcome for/u);
    assert.throws(() => mergedOutcomes(jobs, [first ?? [], first ?? [], ...others]), /in two pieces/u);
    assert.throws(() => mergedOutcomes(jobs.slice(1), piecesOf(jobs, 2)), /do not have/u);
  });

  it("無い組を頼むと止まる", () => {
    [
      [0, 3],
      [4, 3],
      [1, 0],
      [1.5, 3],
      [2, Number.NaN],
    ].forEach(([piece = 0, pieces = 0]) => assert.throws(() => jobsOfPiece(jobsFor(3), piece, pieces), /no piece/u, `${piece}/${pieces}`));
  });
});
