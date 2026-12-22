import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { compassPointSpans, streetEndDirectionSpans } from "../packages/chaff/src/detectors/compass-point.ts";

// undefined-acronym and a compass point written short at the head of a line before a place (NE Pacific Basin:): an everyday
// abbreviation of a direction, not an acronym to spell out. The sentences are self-written.

before(async () => {
  await en.prepare?.({ pos: true });
});

const POINTS = ["NE", "NW", "SE", "SW", "SSW", "ENE"];
const pointsIn = (text: string): string[] => compassPointSpans(text, POINTS).map((span) => text.slice(span.start, span.end));

describe("compassPointSpans", () => {
  it("covers a compass point heading a line, a list item or a heading, before a capitalised word", () => {
    assert.deepEqual(pointsIn("NE Pacific Basin:"), ["NE"]);
    assert.deepEqual(pointsIn("Storms:\n- SW Atlantic\n## ENE Lerwick"), ["SW", "ENE"]);
  });

  it("does not cover a compass point alone, before a lower-case word or before capitals", () => {
    assert.deepEqual(pointsIn("The wind is NE."), []);
    assert.deepEqual(pointsIn("The SE team met."), []);
    assert.deepEqual(pointsIn("The NE QPV office."), []);
    assert.deepEqual(pointsIn("The NEW Pacific."), []);
    assert.deepEqual(pointsIn("Storms in the SW Atlantic."), []);
    assert.deepEqual(pointsIn("- [SE Role?](https://example.com/video)"), []);
    assert.deepEqual(compassPointSpans("NE Pacific", []), []);
  });
});

describe("streetEndDirectionSpans", () => {
  const endsIn = (text: string): string[] => streetEndDirectionSpans(text, POINTS).map((span) => text.slice(span.start, span.end));

  it("covers the point that ends a street after a house number, before a comma or the end of the line", () => {
    assert.deepEqual(endsIn("12 Harbour Street NW, Suite 4"), ["NW"]);
    assert.deepEqual(endsIn("Lerwick Office\n  450 K Road SE\n  Lerwick"), ["SE"]);
  });

  it("does not cover a point without a house number, inside a sentence, or with no points", () => {
    assert.deepEqual(endsIn("Harbour Street NW, Suite 4"), []);
    assert.deepEqual(endsIn("In 2024 the NW team met."), []);
    assert.deepEqual(endsIn("12 Harbour Street NW office"), []);
    assert.deepEqual(streetEndDirectionSpans("12 Harbour Street NW,", []), []);
  });
});

describe("undefined-acronym and compass points", () => {
  it("does not report a compass point that heads a place, and still reports another acronym", () => {
    const source = ["NE Pacific Basin:", "", "- The LRK office tracks storms.", "", "NW Pacific Basin:", "", "- SSW Atlantic: calm.", ""].join("\n");
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["LRK"]);
  });

  it("does not report the point that ends a street in an address", () => {
    const source = ["The LRK office tracks storms.", "", "Write to:", "", "  12 Harbour Street NW, Suite 4", "  Lerwick 20006", ""].join("\n");
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["LRK"]);
  });

  it("still reports the same letters used as an acronym", () => {
    assert.deepEqual(reportedAcronyms(en, "The SE team met the LRK office.\n", "docs/faq"), ["SE", "LRK"]);
  });
});
