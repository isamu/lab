import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fieldPaths, isStringListRecord, missingFrom, promised } from "./stability-census.ts";
import { OUTPUTS, outputPaths } from "./stability-outputs.ts";

// docs/stability.md: the field names of the machine-readable outputs (JSON, JSON lines, SARIF) are promised until 2.0.
// A field may be added; a promised field that is gone or renamed fails here.

const outputPromise = (): Record<string, string[]> => {
  const raw = promised("output.json");
  if (!isStringListRecord(raw)) throw new Error("test/fixtures/stability/output.json: each output is a list of field paths");
  return raw;
};

const PROMISE = outputPromise();

describe("the promised fields of the machine-readable outputs (docs/stability.md)", () => {
  it("every promised output is one this census runs", () => {
    assert.deepEqual(missingFrom(Object.keys(PROMISE), Object.keys(OUTPUTS)), []);
  });

  Object.entries(PROMISE).forEach(([name, fields]) => {
    it(name, async () => {
      const output = OUTPUTS[name];
      assert.ok(output !== undefined, `no run for ${name}`);
      assert.deepEqual(missingFrom(fields, await outputPaths(output)), []);
    });
  });

  it("reads a field path through lists, data-keyed maps and nested tree nodes", () => {
    const value = { a: [{ b: 1 }], m: { "blog/tech": { runs: true } }, children: [{ kind: "x", children: [{ kind: "y" }] }] };
    const paths = [...fieldPaths(value, { maps: ["m"] })];
    assert.deepEqual(paths, ["a", "a[].b", "m", "m.*", "m.*.runs", "children", "children[].kind", "children[].children"]);
  });

  it("the census names a field that was renamed", () => {
    const renamed = fieldPaths({ runs: [{ results: [{ rule: "x" }] }] });
    assert.deepEqual(missingFrom(["runs[].results[].ruleId"], renamed), ["runs[].results[].ruleId"]);
  });
});
