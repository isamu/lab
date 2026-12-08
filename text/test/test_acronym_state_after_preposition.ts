import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { placedStateSpans } from "../packages/chaff/src/detectors/state-code-place.ts";

// undefined-acronym and a US state's postal code naming a place (landfall in TX) in a document that writes states that
// way after its places (Springfield, IL). The sentences are self-written.

before(async () => {
  await en.prepare?.({ pos: true });
});

const STATES = ["TX", "IL", "CA", "OR"];
const PREPOSITIONS = ["in", "near", "from"];
const statesIn = (text: string): string[] => placedStateSpans(text, STATES, PREPOSITIONS).map((span) => text.slice(span.start, span.end));

describe("placedStateSpans", () => {
  it("covers a state code after a preposition when the document writes a state after a place", () => {
    assert.deepEqual(statesIn("Printed in Springfield, IL.\n\nThe storm made landfall in TX."), ["TX"]);
    assert.deepEqual(statesIn("Printed in Springfield, IL.\n\nA storm near TX and one from CA, then rain."), ["TX", "CA"]);
  });

  it("does not cover a state code when no place in the document is followed by a state", () => {
    assert.deepEqual(statesIn("The storm made landfall in TX."), []);
  });

  it("does not cover a state code that is not after a preposition, or that runs into capitals or digits", () => {
    assert.deepEqual(statesIn("Printed in Springfield, IL.\n\nThe TX office is open."), []);
    assert.deepEqual(statesIn("Printed in Springfield, IL.\n\nA storm in TX 75001 and in CA Team."), []);
    assert.deepEqual(placedStateSpans("Springfield, IL. Landfall in TX.", [], PREPOSITIONS), []);
    assert.deepEqual(placedStateSpans("Springfield, IL. Landfall in TX.", STATES, []), []);
  });
});

describe("undefined-acronym and a state code after a preposition", () => {
  it("does not report the state in a document that writes states after its places", () => {
    const source = ["The book was printed in Springfield, IL.", "", "- A storm made landfall in TX.", "- The LRK office kept the logs.", ""].join("\n");
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["LRK"]);
  });

  it("still reports the code in a document that writes no state after a place", () => {
    const source = ["- A storm made landfall in TX.", "- The LRK office kept the logs.", ""].join("\n");
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["TX", "LRK"]);
  });
});
