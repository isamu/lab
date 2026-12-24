import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { structure } from "../packages/lang-ja/src/structure.ts";
import { numberRunAt, type NumberRun } from "../packages/chaff/src/compare/number-run.ts";

const LONG = 100_000;
/** The longest text the language may be asked to read as a number, and how often, for one number of the document. */
const MOST_CALLS = 100;
const MOST_LETTERS = 400;

type Counted = { readonly run: NumberRun | undefined; readonly calls: number; readonly longest: number };

const counted = (text: string, start = 0): Counted => {
  const asked: number[] = [];
  const number = (written: string): number | undefined => {
    asked.push(written.length);
    return structure.number?.(written);
  };
  const run = numberRunAt({ text, structure: { ...structure, number }, opensWord: () => false, nextFigure: undefined, goesOn: () => false }, start);
  return { run, calls: asked.length, longest: Math.max(0, ...asked) };
};

describe("numberRunAt", () => {
  it("reads the longest run and says where it ends", () => {
    assert.deepEqual(counted("2万5千円").run, { value: 25_000, end: 4, leadWeight: 10_000 });
    assert.deepEqual(counted("1億2000 万円").run, { value: 120_000_000, end: 8, leadWeight: 100_000_000 });
    assert.deepEqual(counted("2万5,000円").run, { value: 25_000, end: 7, leadWeight: 10_000 });
    assert.equal(counted("2万円").run, undefined);
    assert.equal(counted("2万5.5").run, undefined);
  });

  [`1個${"1".repeat(LONG)}`, `1万${"1".repeat(LONG)}`, "1,2,".repeat(LONG), "1個2".repeat(LONG), "1万 ".repeat(LONG), `1万1${",000".repeat(LONG)}円`].forEach(
    (text) => {
      it(`asks the language a bounded number of times about ${text.slice(0, 8)}…`, () => {
        const { calls, longest } = counted(text);
        assert.ok(calls <= MOST_CALLS, String(calls));
        assert.ok(longest <= MOST_LETTERS, String(longest));
      });
    },
  );
});
