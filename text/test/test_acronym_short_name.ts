import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { shortNameAcronyms } from "../packages/chaff/src/detectors/acronym-short-name.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// undefined-acronym and a name shortened by its letters (QP Village for Quay Port Village): the document writes the name in
// full, and the short form keeps the last word. Examples are self-written.

const shortened = (body: string): string[] => [...shortNameAcronyms(body)];

describe("shortNameAcronyms", () => {
  it("valid: the letters and the last word of a name written in full, before or after", () => {
    assert.deepEqual(shortened("Open the Quay Port Village map. The QP Village map is new."), ["QP"]);
    assert.deepEqual(shortened("The HL Office opens. The Harbour Lerwick Office closes."), ["HL"]);
  });

  it("invalid: no full name, a full name with other initials or another last word, letters alone, empty text", () => {
    assert.deepEqual(shortened("The QP Village map is new."), []);
    assert.deepEqual(shortened("The quay port village. The QP Village map."), []);
    assert.deepEqual(shortened("Quay Port Office. The QP Village map."), []);
    assert.deepEqual(shortened("Quay Harbour Village. The QP Village map."), []);
    assert.deepEqual(shortened("The QPV runs. Quay Port Village."), []);
    assert.deepEqual(shortened(""), []);
  });
});

describe("undefined-acronym: a name shortened by its letters", () => {
  it("valid: the short form of a name the document writes in full is not reported; other letters are", () => {
    const source = "# Tools\n\nWe use Quay Port Village daily. The QP Village map shows the SRE desk.\n";
    assert.deepEqual(reportedAcronyms(en, source), ["SRE"]);
  });

  it("invalid: without the full name the letters are reported", () => {
    assert.deepEqual(reportedAcronyms(en, "# Tools\n\nThe QP Village map shows the SRE desk.\n"), ["QP", "SRE"]);
  });

  it("valid: in a Japanese document as well", () => {
    assert.deepEqual(reportedAcronyms(ja, "# 道具\n\nQuay Port Village を使います。QP Village の地図にSREの席があります。\n"), ["SRE"]);
  });
});
