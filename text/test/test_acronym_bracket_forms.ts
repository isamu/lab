import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { bracketFormAcronyms } from "../packages/chaff/src/detectors/acronym-bracket-forms.ts";

// undefined-acronym: a name right before a bracket, or beside a slash, that spells letters the bracket holds with something
// else. Self-written.

const known = (body: string): string[] => [...bracketFormAcronyms(body)].toSorted((left, right) => left.localeCompare(right, "en"));

describe("bracketFormAcronyms", () => {
  const cases: readonly (readonly [string, readonly string[]])[] = [
    ["We ran the harbour tide model 2 (HTM 2) twice.", ["HTM"]],
    ["It uses the Generic Pier Timetable 3 (GPT3) planner.", ["GPT"]],
    ["the wind driven slope current functional (WD SC2) and", ["SC", "WD"]],
    ["the new outer quay berth allocation plan (nw BAP) sets", ["BAP"]],
    ["Northern mooring chain strength (Northern MCS) limits", ["MCS"]],
    ["converted into a deferred berth unit (each, an “Adjusted DBU”) with", ["DBU"]],
    ["the Contract Register for Lerwick™ Harbour Pilots (LCR, set out in section 4) lists", ["LCR"]],
    ["paid by the Hamburger Forschungsgruppe (HFG, Hamburg Research Group) in", ["HFG"]],
    ["Pier Maintenance System/Harbour Asset Register (PMS/HAR) and", ["HAR", "PMS"]],
    ["The yard runs PMS/HAR (Pier Maintenance System/Harbour Asset Register).", ["HAR", "PMS"]],
    ["call Tides and Moorings/Operations, Safety, and Pilotage (TM/OSP) first", ["OSP", "TM"]],
    ["Berth Description/BD#: Outer quay", ["BD"]],
  ];
  cases.forEach(([body, expected]) => {
    it(JSON.stringify(body), () => {
      assert.deepEqual(known(body), expected);
    });
  });

  const unexplained: readonly string[] = [
    "The harbour clerk keeps the log (HTM 2) here.",
    "The crew filled in the forms (QPV, handbook, tide table).",
    "The Outer Quay Office (QPV, HTM, SRE) wrote.",
    "a deferred berth unit (each, an “Adjusted QPV”) with",
    "Harbour clerks/pilots (QPV/HTM) sign.",
    "The yard runs QPV/HTM (outer quay/inner quay).",
    "a deferred berth unit (hereinafter “DBU”) with",
    "the deferred berth unit (see DBU) has",
    "Outer Quay/QPV",
    "the log/HTM",
    "go to file model 2 (FM 2)",
    "the Harbour Tide Model 2031 (HTM 31) sets",
    "",
  ];
  unexplained.forEach((body) => {
    it(`nothing in ${JSON.stringify(body)}`, () => {
      assert.deepEqual(known(body), []);
    });
  });

  it("reads a long line of capitals and slashes without trouble", () => {
    assert.deepEqual(known("A B/".repeat(20_000)), []);
  });
});

describe("undefined-acronym with a bracket that holds more than the letters", () => {
  const reported = (text: string): string[] => reportedAcronyms(en, `# Log\n\n${text}\n`);
  it("does not ask for a name the text gives", () => {
    assert.deepEqual(reported("We ran the harbour tide model 2 (HTM 2) twice. The HTM run was short."), []);
    assert.deepEqual(reported("Each share becomes a deferred berth unit (each, an “Adjusted DBU”). A DBU is paid later."), []);
  });
  it("still asks where the words do not spell the letters", () => {
    assert.deepEqual(reported("The clerk keeps the log (QPV 2) here. The QPV run was short."), ["QPV"]);
  });
});
