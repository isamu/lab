import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { titleJoinerLineSpans } from "../packages/chaff/src/detectors/title-joiner-line.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// undefined-acronym: a title set in capitals over several lines keeps its small word on a line of its own
// (CHARTER / OF / THE QUAY PORT VILLAGE). That OF is a word of the title. Self-written text only.

const JOINERS = ["of", "for", "and", "in"];
const linesIn = (source: string): string[] => titleJoinerLineSpans(source, JOINERS).map((span) => source.slice(span.start, span.end));

describe("titleJoinerLineSpans", () => {
  it("a joiner alone on its line between lines in capitals, blank lines and trailing spaces between", () => {
    assert.deepEqual(linesIn("AMENDED CHARTER \n\n\nOF \n\n\nTHE QUAY PORT VILLAGE \n"), ["OF"]);
    assert.deepEqual(linesIn("RULES\nFOR\nHARBOUR PILOTS"), ["FOR"]);
  });

  it("not a joiner beside a line with small letters, at the edge of the text, or a word that is no joiner", () => {
    assert.deepEqual(linesIn("Amended Charter\n\nOF\n\nTHE QUAY PORT VILLAGE"), []);
    assert.deepEqual(linesIn("OF\n\nTHE QUAY PORT VILLAGE"), []);
    assert.deepEqual(linesIn("AMENDED CHARTER\n\nOF"), []);
    assert.deepEqual(linesIn("AMENDED CHARTER\n\nHDK\n\nTHE QUAY PORT VILLAGE"), []);
    assert.deepEqual(linesIn("AMENDED CHARTER\n\nOF THE\n\nQUAY PORT VILLAGE"), []);
    assert.deepEqual(titleJoinerLineSpans("RULES\nFOR\nPILOTS", []), []);
  });
});

describe("undefined-acronym: a title's small word on a line of its own", () => {
  it("OF between two lines of a title in capitals is no acronym; other letters still count", () => {
    const source =
      "AMENDED CHARTER \n\n\nOF \n\n\nTHE QUAY PORT VILLAGE \n\n\nThe name of the body is the Quay Port Village (the “Village”). The HDK and QRS keep its books.\n";
    assert.deepEqual(reportedAcronyms(en, source, "legal/contract"), ["HDK", "QRS"]);
  });
});
