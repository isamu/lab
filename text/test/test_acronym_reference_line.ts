import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { referenceLineSpans, catalogueNumberSpans } from "../packages/chaff/src/detectors/reference-line.ts";

// undefined-acronym and a reference written as a line of its own in the author-date style (Surname, I.J. (2001): "Title"
// …), labelled as one (Reference: …) or a book's imprint (Publisher, Place, 2001, 286 pp.): the capitals in it are the cited work's (a series number, a journal's abbreviated title, a publisher's trade name), not
// the writer's. So is a report's catalogue number (QPV/RT-No. 12) wherever it is cited. The sentences are self-written.

before(async () => {
  await en.prepare?.({ pos: true });
});

const covered = (spans: readonly { start: number; end: number }[], source: string, word: string): boolean => {
  const at = source.indexOf(word);
  return spans.some((span) => span.start <= at && at + word.length <= span.end);
};

const HEADINGS = ["References", "Reference"];

describe("referenceLineSpans", () => {
  it("covers an author-date line with a title or a page, a line labelled as a reference, and an imprint", () => {
    const lines = [
      "Rowe, K.L. (2004): “Notes on the QPV series” Tech. Memo. QPV LRT 12, 40 pp.",
      "Rowe, K.L., and B.T. Marsh (1998): “Wind and QPV records” Jour. Coast. Res., 7, pp.10-20",
      "Rowe, K.L., B.T. Marsh, 1981: Salt and Spray, Ann. QPV Acad. Sci., 12, 3, p. 10-22.",
      "Rowe, Kate “Storms and Sailors” 2001 QPV-ZEN Publishers, Springfield",
      "Rowe,K.L., and B.T. Marsh, 2001: “Storm Records” Technical Memorandum QPV/LRT-1",
      "Reference: Rowe, K.L. (2004): “Notes on the QPV series” Tech. Memo. QPV LRT 12, 40 pp.",
      "References: Marsh, B.T. (1998): “Using the QPV scheme” Jour. Coast. Res., 7, pp.10-20",
      "Reference: Storm Records 1900 to 2000, Technical Memorandum QPV LRT-5, 2004, Kate Rowe.",
      "QPV-ZEN, Springfield, 2001, 286 pp.",
    ];
    lines.forEach((line) => assert.equal(covered(referenceLineSpans(line, HEADINGS), line, "QPV"), true, line));
  });

  it("does not cover prose, a list item, or a line without a year or a mark of a publication", () => {
    const lines = [
      "The QPV office reported a storm in 2004.",
      "Rowe, the director, said the QPV office opened in 2004.",
      "- Rowe, K.L. (2004): “Notes on the QPV series” Tech. Memo. QPV LRT 12, 40 pp.",
      "Rowe, K.L. said the QPV office would close.",
      "Rowe, K.L. (2004) wrote that the QPV office would close.",
      "Reference: the QPV office has the records.",
      "The QPV office printed the 2001 report in 286 pp.",
    ];
    lines.forEach((line) => assert.equal(covered(referenceLineSpans(line, HEADINGS), line, "QPV"), false, line));
    assert.deepEqual(referenceLineSpans("", HEADINGS), []);
  });
});

describe("catalogueNumberSpans", () => {
  it("covers capitals joined to a catalogue number (QPV/RT-No. 12)", () => {
    const text = "The guide (QPV/RT-No. 12, Report No. 4) is a must read.";
    assert.equal(covered(catalogueNumberSpans(text), text, "QPV"), true);
    assert.equal(covered(catalogueNumberSpans(text), text, "RT"), true);
  });

  it("does not cover capitals with no catalogue number after them", () => {
    assert.deepEqual(catalogueNumberSpans(""), []);
    ["The QPV/RT office opened.", "The QPV No. 12 office opened.", "The QPV-RT unit is new."].forEach((text) =>
      assert.equal(covered(catalogueNumberSpans(text), text, "QPV"), false, text),
    );
  });
});

describe("undefined-acronym and author-date reference lines", () => {
  it("does not report the capitals of a reference line or of a catalogue number", () => {
    const source = [
      "Storms are tracked by the LRK office.",
      "",
      "References:",
      "",
      "Rowe, K.L. (2004): “Notes on the QPV series” Tech. Memo. QPV LRT 12, 40 pp.",
      "",
      "Rowe, Kate “Storms and Sailors” 2001 ZEN-TRO Publishers, Springfield",
      "",
      "Reference: Storm Records 1900 to 2000, Technical Memorandum MKD LRT-5, 2004, Kate Rowe.",
      "",
      "A useful book on old storms, by Kate Rowe.",
      "SNO-WEL, Springfield, 2001, 286 pp.",
      "",
      "The guide by K.L. Rowe, BDW/RT-No. 12, is a must read.",
      "",
    ].join("\n");
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["LRK"]);
  });

  it("still reports the same capitals in the writer's prose", () => {
    const source = ["The LRK office tracks storms.", "", "Rowe, K.L. said the QPV office would close in 2004.", ""].join("\n");
    assert.deepEqual(reportedAcronyms(en, source, "docs/faq"), ["LRK", "QPV"]);
  });
});
