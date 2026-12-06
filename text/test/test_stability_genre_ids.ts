import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { GENRES } from "../packages/chaff/src/genre.ts";
import { isRecord, isStringList, missingFrom, promised } from "./stability-census.ts";

// docs/stability.md: a genre id chaff.yaml, --genre and front matter accept is promised until 2.0. A genre chaff adds is not a failure.

const promisedGenres = (): string[] => {
  const raw = promised("genre-ids.json");
  if (!isRecord(raw) || !isStringList(raw["genres"])) throw new Error("test/fixtures/stability/genre-ids.json: genres is a list of genre ids");
  return raw["genres"];
};

describe("the promised genre ids (docs/stability.md)", () => {
  it("every promised genre id is still accepted", () => {
    assert.deepEqual(missingFrom(promisedGenres(), GENRES), []);
  });

  it("a genre that is gone fails", () => {
    assert.deepEqual(missingFrom(["legal/contract", "no-such/genre"], GENRES), ["no-such/genre"]);
  });
});
