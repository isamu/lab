import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { spelledInOwnHeading } from "../packages/chaff/src/detectors/acronym-gloss.ts";

// undefined-acronym and a name written out in the heading or headword just above the acronym: the section's own heading
// (### Real Time Information and RTI above RTI), a headword with the acronym given as its abbreviation (Astronomical Unit / (abbrev. AU)),
// and a glossary headword whose entry lists the words of its letters with a gloss after each. Examples are self-written.

const section = (heading: string, ...texts: string[]) => ({ heading, sentences: texts.map((text) => ({ text })) });
const JOINERS = (en.lexicons["heading-phrase-joiner"] ?? []).map((entry) => entry.pattern);
const spelled = (...sections: ReturnType<typeof section>[]): string[] => [...spelledInOwnHeading(sections, JOINERS)];

describe("spelledInOwnHeading", () => {
  it("valid: an acronym used in a section whose heading pairs it with its name, in any case, small words skipped", () => {
    assert.deepEqual(spelled(section("Real Time Data and RTD", "Write RTD.")), ["RTD"]);
    assert.deepEqual(spelled(section("trade council vs TC", "Write TC.")), ["TC"]);
    assert.deepEqual(spelled(section("Bureau of Labor Statistics (BLS)", "The BLS counts.")), ["BLS"]);
  });

  it("invalid: a heading with the name alone, another section's heading, a run inside a phrase or across a colon, no joiners, nothing", () => {
    assert.deepEqual(spelled(section("local authority", "Do not use LA.")), []);
    assert.deepEqual(spelled(section("Official languages", "The rules on OL apply.")), []);
    assert.deepEqual(spelled(section("Real Time Data and RTD", "Fine."), section("Other", "Write RTD.")), []);
    assert.deepEqual(spelled(section("City Advances Tech Talent Strategy with New Staff", "The TTS team.")), []);
    assert.deepEqual(spelled(section("Mission One: Transformed services", "The MOT test.")), []);
    assert.deepEqual(spelled(section("local authority", "The SRE joins.")), []);
    assert.deepEqual([...spelledInOwnHeading([section("Real Time Data and RTD", "RTD")])], []);
    assert.deepEqual(spelled(), []);
    assert.deepEqual(spelled(section("", "")), []);
  });
});

describe("undefined-acronym: the name in the heading or headword above", () => {
  it("valid: the section's own heading writes the name and the acronym", () => {
    assert.deepEqual(reportedAcronyms(en, "# Words\n\n### Real Time Data and RTD\n\nDo not write under RTD.\n\nThe SRE joins.\n"), ["SRE"]);
  });

  it("valid: a headword whose entry gives the acronym as its abbreviation", () => {
    assert.deepEqual(reportedAcronyms(en, "# Terms\n\nMean Solar Day\n\n(abbrev. MSD)- The average length of a day.\n\nThe SRE joins.\n"), ["SRE"]);
    assert.deepEqual(reportedAcronyms(en, "# Terms\n\nThe Mean Solar Day (abbr. MSD) is the average length of a day. The SRE joins.\n"), ["SRE"]);
  });

  it("valid: a headword whose entry lists the words of its letters with a gloss in brackets after each", () => {
    const entry = "# 用語\n\nCRUD\n\nCreate（作成）、Read（読み出し）、Update（更新）、Delete（削除）。 データの基本の操作です。\n\nSREも見ます。\n";
    assert.deepEqual(reportedAcronyms(ja, entry), ["SRE"]);
  });

  it("invalid: a heading of another section, a run inside a longer heading, a bracket without a marker word, other words", () => {
    assert.deepEqual(reportedAcronyms(en, "# City Advances Tech Talent Strategy with New Staff\n\nThe TTS team helps.\n\nThe SRE joins.\n"), ["TTS", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, "# Words\n\n### local authority\n\nLower case. Do not use LA.\n\nThe SRE joins.\n"), ["LA", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, "# Words\n\n### Real Time Data and RTD\n\nLower case.\n\n### Other\n\nDo not use RTD.\n\nThe SRE joins.\n"), [
      "RTD",
      "SRE",
    ]);
    assert.deepEqual(reportedAcronyms(en, "# Terms\n\nMean Solar Day\n\n(see MSD)- The average length of a day.\n\nThe SRE joins.\n"), ["MSD", "SRE"]);
    const entry = "# 用語\n\nCRUD\n\nCreate（作成）、Write（書き込み）。 データの操作です。\n\nSREも見ます。\n";
    assert.deepEqual(reportedAcronyms(ja, entry), ["CRUD", "SRE"]);
  });
});
