import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { capitalDeterminerSpans } from "../packages/chaff/src/detectors/acronym-name.ts";
import { streetDirectionSpans } from "../packages/chaff/src/detectors/compass-point.ts";
import { writtenAsLetterAndWordIn } from "../packages/chaff/src/detectors/acronym-mention.ts";

// undefined-acronym: ordinary words and names in capitals, and the compass point of a street. Self-written.

const textsOf = (text: string, spans: readonly { readonly start: number; readonly end: number }[]): string[] =>
  spans.map((span) => text.slice(span.start, span.end));

const reported = (text: string): string[] => reportedAcronyms(en, `# Log\n\n${text}\n`);

before(async () => {
  await en.prepare?.({ pos: true });
});

describe("streetDirectionSpans", () => {
  const directions = (text: string): string[] => textsOf(text, streetDirectionSpans(text, ["NW", "SE"], ["OH", "DC"]));
  const cases: readonly (readonly [string, readonly string[]])[] = [
    ["Address: 12 Quay Harbour Drive NW Lerwick, Ohio 44799", ["NW"]],
    ["12 Harbour Ave. NW\nLerwick, DC 20299", ["NW"]],
    ["12 Harbour Avenue SE, Lerwick, OH 44799", ["SE"]],
    ["12 Harbour Street NW Port Lerwick, New Orkney 44799-0012", ["NW"]],
    ["12 Harbour Drive NW Lerwick", []],
    ["the 12 Harbour Clerks SE Role", []],
    ["12 clerks NW Lerwick, Ohio 44799", []],
    ["", []],
  ];
  cases.forEach(([text, expected]) => {
    it(JSON.stringify(text), () => {
      assert.deepEqual(directions(text), expected);
    });
  });
  it("finds nothing without the lexicon", () => {
    assert.deepEqual(streetDirectionSpans("12 Harbour Drive NW Lerwick, OH 44799", [], ["OH"]), []);
  });
});

describe("capitalDeterminerSpans", () => {
  const words = (text: string): string[] => textsOf(text, capitalDeterminerSpans(text, ["the", "this", "a"]));
  it("an article or a determiner in capitals before a word in capitals", () => {
    assert.deepEqual(words("ARTICLE 2 THE HARBOUR lies north"), ["THE"]);
    assert.deepEqual(words("ARTICLE 2\nTHE BERTHS"), ["THE"]);
  });
  it("not one before a short acronym, a lower-case word or nothing", () => {
    assert.deepEqual(words("THE QPV office"), []);
    assert.deepEqual(words("the THE ranking"), []);
    assert.deepEqual(words("OTHE HARBOUR"), []);
    assert.deepEqual(words("THE"), []);
  });
});

describe("writtenAsLetterAndWordIn", () => {
  it("a name of one capital and a capitalised word, inside the text", () => {
    assert.ok(writtenAsLetterAndWordIn("The QBerth log", "QBERTH"));
    assert.ok(writtenAsLetterAndWordIn("QBerth", "QBERTH"));
  });
  it("not an acronym in mixed capitals, a plural or part of a word", () => {
    assert.ok(!writtenAsLetterAndWordIn("the SdCode list", "SDCODE"));
    assert.ok(!writtenAsLetterAndWordIn("the TCoP list", "TCOP"));
    assert.ok(!writtenAsLetterAndWordIn("QBerths", "QBERTH"));
    assert.ok(!writtenAsLetterAndWordIn("", "QBERTH"));
  });
});

describe("undefined-acronym and words in capitals", () => {
  it("does not ask for a name, a word or a street's direction", () => {
    assert.deepEqual(reported("The QBERTH mark is ours. The QBerth log is open."), []);
    assert.deepEqual(reported("Our boat carries a painted LOGO."), []);
    assert.deepEqual(reported("ARTICLE 2\nTHE BERTHS\nBoats tie up here."), []);
    assert.deepEqual(reported("Write to 12 Harbour Avenue NW Lerwick, Ohio 44799 today."), []);
  });
  it("still asks for an acronym beside them", () => {
    assert.deepEqual(reported("The QPV office chose a LOGO."), ["QPV"]);
    assert.deepEqual(reported("The NW office keeps the log."), ["NW"]);
  });
});
