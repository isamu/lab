import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// number-without-unit: a bare number glossed in brackets in another unit. All examples are self-written.

const RULE = "number-without-unit";
const findingsOf = (source: string): readonly string[] => namedRuleRun(RULE, source, en).findings;

describe("number-without-unit: a number glossed in another unit", () => {
  it("points at the bare number whose gloss converts back to the line's first unit", () => {
    assert.deepEqual(findingsOf("Days reach 70-85°F (21-29°C) and nights fall to about 50 (10°C) in spring.\n"), [
      '"50" has no unit (the bracket after it converts from "°F", as the line\'s other values do)',
    ]);
    assert.deepEqual(findingsOf("The loop is 6 km (3.7 miles) and the spur adds 3 (1.9 miles) more.\n"), [
      '"3" has no unit (the bracket after it converts from "km", as the line\'s other values do)',
    ]);
  });

  it("says nothing when the gloss does not convert back, or the line has no other gloss", () => {
    assert.deepEqual(findingsOf("Days reach 70-85°F (21-29°C), and Route 62 (10°C at dawn) is cold.\n"), []);
    assert.deepEqual(findingsOf("Days reach 70-85°F (21-29°C) on Route 62 (17°C).\n"), []);
    assert.deepEqual(findingsOf("Nights fall to about 50 (10°C) in spring.\n"), []);
    assert.deepEqual(findingsOf("Days reach 70°F (21°C).\n\nNights fall to about 50 (10°C).\n"), []);
  });

  it("says nothing when every value carries its unit", () => {
    assert.deepEqual(findingsOf("Days reach 70-85°F (21-29°C) and nights fall to 50°F (10°C).\n"), []);
  });
});
