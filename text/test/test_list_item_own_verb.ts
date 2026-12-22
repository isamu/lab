import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// list-item-form-mix: a word whose adjective reading needs a possessive before it (our own, its own) opens an item only as
// a verb (Own the release). Every example is self-written.

const flagged = (...items: string[]): string[] =>
  runRules(buildDocument("t.md", ["# Duties", "", ...items.map((item) => "- " + item), ""].join("\n"), en), loadRules("en"), {}, true, "blog/tech")
    .findings.filter((finding) => finding.rule === "list-item-form-mix")
    .map((finding) => `${finding.variant ?? ""}:${String(finding.values["written"])}`);

before(async () => {
  await en.prepare?.({ pos: true });
});

describe("list-item-form-mix: Own at the head of an item is a verb", () => {
  it("reads Own before a bare noun as an imperative, so the gerund among the imperatives is the odd form", () => {
    assert.deepEqual(
      flagged(
        "Building a search page for the shop",
        "Improve and test the indexing of new items",
        "Own speed and scaling of the search service",
        "Build quick services and tools in Go",
      ),
      ["head-gerund:Building a search page for the shop"],
    );
  });

  it("does not read own after a possessive as a verb", () => {
    assert.deepEqual(flagged("Your own laptop and charger", "A desk in the shared office", "Lunch on Fridays", "Travel to the summer meeting"), []);
  });
});
