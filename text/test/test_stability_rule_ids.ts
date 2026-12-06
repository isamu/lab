import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { isRecord, isStringList, missingFrom, promised } from "./stability-census.ts";

// docs/stability.md: the id of a stable rule is promised until 2.0. A rule chaff adds is not a failure; a promised id that
// is no longer a rule chaff ships fails here.

const stableIds = (): string[] => {
  const raw = promised("rule-ids.json");
  if (!isRecord(raw) || !isStringList(raw["stable"])) throw new Error("test/fixtures/stability/rule-ids.json: stable is a list of rule ids");
  return raw["stable"];
};

describe("the promised rule ids (docs/stability.md)", () => {
  it("every promised id is a rule chaff ships", () => {
    const shipped = loadRules("en").map((rule) => rule.id);
    assert.deepEqual(missingFrom(stableIds(), shipped), []);
  });

  it("a promised rule is still stable", () => {
    const experimental = loadRules("en")
      .filter((rule) => rule.status !== "stable")
      .map((rule) => rule.id);
    assert.deepEqual(
      stableIds().filter((id) => experimental.includes(id)),
      [],
    );
  });
});
