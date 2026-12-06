import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { isRecord, isStringList, missingFrom, promised } from "./stability-census.ts";

// docs/stability.md: the id of a stable rule is promised until 2.0. A rule chaff adds is not a failure; a promised id that
// is neither a rule chaff ships nor in a rule's renamed_from (still read, with a warning) fails here.

const stableIds = (): string[] => {
  const raw = promised("rule-ids.json");
  if (!isRecord(raw) || !isStringList(raw["stable"])) throw new Error("test/fixtures/stability/rule-ids.json: stable is a list of rule ids");
  return raw["stable"];
};

describe("the promised rule ids (docs/stability.md)", () => {
  it("every promised id is a rule chaff ships, or the old id of a renamed one", () => {
    const shipped = loadRules("en").flatMap((rule) => [rule.id, ...(rule.renamed_from ?? [])]);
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
