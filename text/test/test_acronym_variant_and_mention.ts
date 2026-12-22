import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { caseVariantsIn, spelledOutAcronyms, writtenAsWordIn, writtenInLowerCaseIn } from "../packages/chaff/src/detectors/acronym-mention.ts";
import { linkedListTerms } from "../packages/chaff/src/detectors/acronym-link.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// undefined-acronym: an acronym explained under another capitalisation (TCoP, then TCOP), one spelled out in a sentence about
// the abbreviation itself (the abbreviation DOB … date of birth), and a term in a list whose nested link names it (- GPL, then
// [GNU General Public License](…)). Every example is self-written.

const MENTIONS = ["abbreviation", "acronym", "stands for", "short for", "spell out"];

describe("undefined-acronym: the same acronym in other capitals", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("does not report an acronym expanded under another capitalisation", () => {
    assert.deepEqual(reportedAcronyms(en, "Follow the Service Design Code (SdCode) when you build.\n\nRead the SDCODE notes first.\n"), []);
    assert.deepEqual(reportedAcronyms(en, "Read the SDCODE notes first.\n\nFollow the Service Design Code (SdCode) when you build.\n"), []);
  });

  it("still reports it when no capitalisation is expanded", () =>
    assert.deepEqual(reportedAcronyms(en, "Read the SDCODE notes and the SdCode list.\n"), ["SDCODE"]));

  it("caseVariantsIn: other spellings with two capitals or more, as whole words", () => {
    assert.deepEqual(caseVariantsIn("the SdCode list, the SDCODE notes, Sdcode, sdcode, SdCodes", "SDCODE"), ["SdCode"]);
    assert.deepEqual(caseVariantsIn("two CRs passed", "CRS"), []);
    assert.deepEqual(caseVariantsIn("only SDCODE here", "SDCODE"), []);
    assert.deepEqual(caseVariantsIn("", "SDCODE"), []);
  });
});

describe("undefined-acronym: a name in capitals that the text also writes as a word", () => {
  it("does not report capitals the text writes elsewhere as a word inside a sentence", () => {
    assert.deepEqual(reportedAcronyms(en, "Book a hotel or a Zorbex flat.\n\nThe ZORBEX rules apply to the stay.\n"), []);
  });

  it("still reports them when the word only opens a sentence or a line, or the capitals are short", () => {
    assert.deepEqual(reportedAcronyms(en, "Zorbex is fine.\n\nThe ZORBEX rules apply to the stay.\n"), ["ZORBEX"]);
    assert.deepEqual(reportedAcronyms(en, "- Zorbex\n\nThe ZORBEX rules apply to the stay.\n"), ["ZORBEX"]);
    assert.deepEqual(reportedAcronyms(en, "Ask the team, Ops is busy.\n\nThe OPS rota is new.\n"), ["OPS"]);
  });

  it("writtenAsWordIn: a word with only its first letter a capital, after a word, a number, a comma or a slash", () => {
    assert.ok(writtenAsWordIn("a hotel / Zorbex flat", "ZORBEX"));
    assert.ok(writtenAsWordIn("rooms on Zorbex, too", "ZORBEX"));
    assert.ok(!writtenAsWordIn("Zorbex first. Then", "ZORBEX"));
    assert.ok(!writtenAsWordIn("a ZorBex flat and zorbex", "ZORBEX"));
    assert.ok(!writtenAsWordIn("a Zorbexs flat", "ZORBEX"));
    assert.ok(!writtenAsWordIn("the team, Ops", "OPS"));
    assert.ok(!writtenAsWordIn("", "ZORBEX"));
    assert.ok(!writtenAsWordIn("a Zor-bex flat", "ZOR-BEX"));
  });

  it("a hyphened word in capitals that the text also writes in lower case inside a sentence is that word set loud", () => {
    const source = "# Shifts\n\nSome staff work on a stand-by basis.\n\nThe form asks, “Were you a STAND-BY worker?” The QRS joins.\n";
    assert.deepEqual(reportedAcronyms(en, source), ["QRS"]);
  });

  it("writtenInLowerCaseIn: only hyphened capitals, only the whole word in lower case, only inside a sentence", () => {
    assert.ok(writtenInLowerCaseIn("work on a stand-by basis", "STAND-BY"));
    assert.ok(!writtenInLowerCaseIn("a safe place", "SAFE"));
    assert.ok(!writtenInLowerCaseIn("work on a stand-by-pass basis", "STAND-BY"));
    assert.ok(!writtenInLowerCaseIn("work on a pre-stand-by basis", "STAND-BY"));
    assert.ok(!writtenInLowerCaseIn("work on a Stand-by basis", "STAND-BY"));
    assert.ok(!writtenInLowerCaseIn("stand-by\n\nThe STAND-BY rota", "STAND-BY"));
    assert.ok(!writtenInLowerCaseIn("", "STAND-BY"));
    assert.ok(!writtenInLowerCaseIn("a x-ray", "X-RAY"));
  });
});

describe("undefined-acronym: a sentence about the abbreviation that spells it out", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
    await ja.prepare?.({ pos: true });
  });

  it("does not report an acronym a sentence about abbreviations writes out in words", () => {
    assert.deepEqual(reportedAcronyms(en, "Decide whether the abbreviation DOB is clear or whether to spell out date of birth.\n"), []);
    assert.deepEqual(reportedAcronyms(ja, "フォームの DOB は date of birth の略です。\n"), []);
  });

  it("does not report an acronym the paragraph about it writes out in its sentence before", () => {
    assert.deepEqual(reportedAcronyms(en, "### SMEs\n\nThis abbreviation means small and medium-sized enterprises. Use SME for the singular.\n"), []);
  });

  it("still reports it when the words are in another paragraph", () => {
    assert.deepEqual(reportedAcronyms(en, "This abbreviation means small and medium-sized enterprises.\n\nUse SME for the singular.\n"), ["SME"]);
  });

  it("still reports it without the words, without a word about abbreviations, or spelled only with its letters", () => {
    assert.deepEqual(reportedAcronyms(en, "Decide whether the abbreviation DOB is clear to every reader.\n"), ["DOB"]);
    assert.deepEqual(reportedAcronyms(en, "Check whether DOB is right for the date of birth.\n"), ["DOB"]);
    assert.deepEqual(reportedAcronyms(en, "Write abbreviations without full stops: QZB, not Q.Z.B.\n"), ["QZB"]);
  });

  it("spelledOutAcronyms reads only sentences with a mention", () => {
    assert.deepEqual([...spelledOutAcronyms(["The acronym SLO is short for service level objective."], MENTIONS)], ["SLO"]);
    assert.deepEqual([...spelledOutAcronyms(["The SLO is a service level objective."], MENTIONS)], []);
    assert.deepEqual([...spelledOutAcronyms([], MENTIONS)], []);
    assert.deepEqual([...spelledOutAcronyms(["The acronym SLO is short for service level objective."], [])], []);
  });

  it("spelledOutAcronyms skips small words and reads a hyphened word as one, across the sentences of a passage", () => {
    const passage = "This abbreviation means small and medium-sized enterprises. Use SME for the singular.";
    assert.deepEqual([...spelledOutAcronyms([passage], MENTIONS)], ["SME"]);
    assert.deepEqual([...spelledOutAcronyms(["The acronym RTI stands for real-time information."], MENTIONS)], ["RTI"]);
    assert.deepEqual([...spelledOutAcronyms(["The abbreviation BLS is short for the bureau of labor statistics."], MENTIONS)], ["BLS"]);
  });

  it("spelledOutAcronyms does not join words out of order, or passages", () => {
    assert.deepEqual([...spelledOutAcronyms(["This abbreviation means enterprises of small and medium size. Use SME for one."], MENTIONS)], []);
    assert.deepEqual([...spelledOutAcronyms(["This abbreviation means small and medium-sized enterprises.", "Use SME for one."], MENTIONS)], []);
  });
});

describe("undefined-acronym: a term in a list whose nested link names it", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  const LICENCES = [
    "Licences we accept:",
    "",
    "- QPL",
    "  - [Quiet Public Licence version 2 | Licence Library](https://example.com/qpl)",
    "- ZXPL",
    "  - [About the ZXPL](https://example.com/zxpl/about)",
    "- QC-BY",
    "  - [Quiet Commons — Attribution 4.0 — QC BY 4.0](https://example.com/qc-by)",
    "",
  ].join("\n");

  it("does not report the terms whose nested link names them", () => assert.deepEqual(reportedAcronyms(en, LICENCES), []));

  it("still reports a term whose link does not name it, a link that is not nested, or a term in a sentence", () => {
    assert.deepEqual(reportedAcronyms(en, "Tools:\n\n- ZQX\n  - [Console](https://example.com/console)\n"), ["ZQX"]);
    assert.deepEqual(reportedAcronyms(en, "Tools:\n\n- ZQ\n  - [The zebra quilt](https://example.com/zq)\n"), ["ZQ"]);
    assert.deepEqual(reportedAcronyms(en, "Tools:\n\n- ZQX\n- [About the ZQX](https://example.com/zqx)\n"), ["ZQX"]);
    assert.deepEqual(reportedAcronyms(en, "- We use ZQX daily.\n  - [About the ZQX](https://example.com/zqx)\n"), ["ZQX"]);
  });

  it("linkedListTerms: by name, by initials, or by the term in the title", () => {
    assert.deepEqual([...linkedListTerms(LICENCES)], ["QPL", "ZXPL", "QC-BY"]);
    assert.deepEqual([...linkedListTerms("- QPL\n\n  - [Quiet Public Licence](https://example.com/qpl)\n")], []);
    assert.deepEqual([...linkedListTerms("")], []);
  });
});
