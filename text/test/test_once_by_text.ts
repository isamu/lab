import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { onceByText } from "../packages/chaff/src/once-by-text.ts";

// rule の YAML は本文ごとに一度だけ解析する（loadRules）。解析した回数を数えて確かめる。

const counted = (parse: (text: string) => unknown): { calls: string[]; once: (text: string) => unknown } => {
  const calls: string[] = [];
  return {
    calls,
    once: onceByText((text) => {
      calls.push(text);
      return parse(text);
    }),
  };
};

describe("onceByText", () => {
  it("同じ本文は一度だけ解析し、同じ値を返す", () => {
    const { calls, once } = counted((text) => ({ text }));
    const first = once("a: 1");
    assert.equal(once("a: 1"), first);
    assert.deepEqual(calls, ["a: 1"]);
  });

  it("違う本文はそれぞれ解析する", () => {
    const { calls, once } = counted((text) => text.length);
    assert.deepEqual(["a", "bb", "a", "bb", "ccc"].map(once), [1, 2, 1, 2, 3]);
    assert.deepEqual(calls, ["a", "bb", "ccc"]);
  });

  it("undefined や null を返す本文も、二度目は解析しない", () => {
    const { calls, once } = counted((text) => (text === "" ? undefined : null));
    assert.equal(once(""), undefined);
    assert.equal(once(""), undefined);
    assert.equal(once("x"), null);
    assert.equal(once("x"), null);
    assert.deepEqual(calls, ["", "x"]);
  });

  it("投げた本文は覚えず、次も解析して同じように投げる", () => {
    const { calls, once } = counted(() => {
      throw new Error("broken");
    });
    assert.throws(() => once("bad"), /broken/u);
    assert.throws(() => once("bad"), /broken/u);
    assert.deepEqual(calls, ["bad", "bad"]);
  });
});
