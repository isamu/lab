import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// undefined-acronym and a ship's name prefix (USS Harrow, NOAAS Tern): part of the vessel's proper name, never expanded in
// use, like HMS before it. The sentences and the ships are made up.

before(async () => {
  await en.prepare?.({ pos: true });
});

describe("undefined-acronym and ship-name prefixes", () => {
  it("does not report a prefix before a ship's name", () => {
    const source = "The scene aboard the USS Harrow was filmed in 1954. The NOAAS Tern and the USNS Petrel sailed later. The LRK office kept the logs.\n";
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["LRK"]);
  });

  it("still reports the letters alone", () => {
    assert.deepEqual(reportedAcronyms(en, "The USS team met the LRK office.\n", "docs/faq"), ["USS", "LRK"]);
  });
});
