import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { abbreviationListAcronyms } from "../packages/chaff/src/detectors/abbreviation-list.ts";

// undefined-acronym and a list about abbreviations themselves, as a style guide writes one: the document names them as
// abbreviations its readers know, so they are known throughout. Examples are self-written.

const MENTIONS = (en.lexicons["abbreviation-noun"] ?? []).map((entry) => entry.pattern);

const doc = (...body: string[]): string => ["# Style", "", ...body, "", "The SRE joins the call."].join("\n");
const jaDoc = (...body: string[]): string => ["# 表記", "", ...body, "", "SREが対応する。"].join("\n");

const listed = (source: string): string[] => [...abbreviationListAcronyms(source, MENTIONS)];

describe("abbreviationListAcronyms", () => {
  it("valid: the items under a lead line about abbreviations that ends with a colon", () => {
    const source = "You need not spell out these abbreviations:\n\n- CCTV\n- DVLA, the licensing agency\n  in the UK\n\nNext.";
    assert.deepEqual(listed(source), ["CCTV", "DVLA", "UK"]);
  });

  it("valid: only the item that talks about abbreviations, under a lead line that does not", () => {
    const source = "You also need not explain:\n\n- file types, like JPG\n- degree abbreviations, like BA or GCSE\n";
    assert.deepEqual(listed(source), ["BA", "GCSE"]);
  });

  it("valid: the rows of a two-column table of abbreviations under such a lead line (letters, a wide gap, the name)", () => {
    const source =
      "The following abbreviations are used here:\n\n   QPV        Quay Port Village\n\n   HB-2       Harbour\n              Board, second\n\nNext.";
    assert.deepEqual(listed(source), ["QPV", "HB"]);
  });

  it("invalid: rows of two columns under a lead line about something else, and a row with a single space", () => {
    assert.deepEqual(listed("The following teams are on call:\n\n   QPV        Quay Port Village\n"), []);
    assert.deepEqual(listed("The following abbreviations are used here:\n\n   QPV Quay Port Village\n"), []);
  });

  it("invalid: a list about something else, a lead without a colon, prose about abbreviations, no words, empty text", () => {
    assert.deepEqual(listed("Our teams:\n\n- SRE\n- QA\n"), []);
    assert.deepEqual(listed("The cases are spelled out below:\n\n- SRE\n- QA\n"), []);
    assert.deepEqual(listed("Abbreviations are listed in the annex.\n\n- SRE\n- QA\n"), []);
    assert.deepEqual(listed("Spell out each abbreviation. The SRE joins.\n"), []);
    assert.deepEqual([...abbreviationListAcronyms("Abbreviations:\n\n- SRE\n", [])], []);
    assert.deepEqual(listed(""), []);
  });
});

describe("undefined-acronym: a list about abbreviations", () => {
  it("valid: the letters a style guide lists as abbreviations are known, in the list and after it", () => {
    assert.deepEqual(
      reportedAcronyms(
        en,
        doc("You do not need to explain these abbreviations, as readers know them:", "", "- CCTV", "- DVLA", "- HM, in a name like HM Treasury"),
      ),
      ["SRE"],
    );
    assert.deepEqual(
      reportedAcronyms(en, doc("You also do not need to explain:", "", "- file types, like DXF", "- qualification abbreviations, like BA or GCSE")),
      ["DXF", "SRE"],
    );
    assert.deepEqual(reportedAcronyms(ja, jaDoc("次の略語は説明しなくてよい：", "", "- CCTV", "- DVLA")), ["SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("These abbreviations need no explanation:", "", "- CCTV", "", "The CCTV runs all night.")), ["SRE"]);
  });

  it("invalid: a list that does not talk about abbreviations, another item of a list, and the same letters used in prose", () => {
    assert.deepEqual(reportedAcronyms(en, doc("Style:", "", "- Spell out each acronym at first use.", "- Ask the CCTV team.")), ["CCTV", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("Teams on call:", "", "- CCTV", "- DVLA")), ["CCTV", "DVLA", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("These abbreviations need no explanation:", "", "- CCTV", "", "The DVLA sends a letter.")), ["DVLA", "SRE"]);
    assert.deepEqual(reportedAcronyms(ja, jaDoc("担当：", "", "- CCTV", "- DVLA")), ["CCTV", "DVLA", "SRE"]);
  });
});
