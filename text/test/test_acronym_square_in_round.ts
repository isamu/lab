import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// undefined-acronym and letters in square brackets inside round ones ((the forecast from Quay State [QSU])): the square bracket
// is the round one nested, so it expands the letters as the round one does. Self-written.

const doc = (sentence: string): string => `# Forecasts\n\n${sentence}\n\nCompare the QSU numbers.\n`;

describe("undefined-acronym: square brackets inside round ones", () => {
  it("valid: letters in square brackets that close the round bracket around them", () => {
    assert.deepEqual(reportedAcronyms(en, doc("The oldest outlook (the forecast from Quay State [QSU]) has run for decades.")), []);
  });

  it("valid: also with a space or quotes inside the square bracket", () => {
    assert.deepEqual(reportedAcronyms(en, doc("The oldest outlook (the forecast from Quay State [ “QSU” ]) has run for decades.")), []);
  });

  it("invalid: square brackets outside any round one, whose words do not give the letters", () => {
    assert.deepEqual(reportedAcronyms(en, doc("The oldest outlook is the forecast from Quay State [QSU].")), ["QSU"]);
  });

  it("invalid: a round bracket closed before the square one, or the square one not closing the round one", () => {
    assert.deepEqual(reportedAcronyms(en, doc("The oldest outlook (a forecast) from Quay State [QSU] has run.")), ["QSU"]);
    assert.deepEqual(reportedAcronyms(en, doc("The oldest outlook (from Quay State [QSU] and others) has run.")), ["QSU"]);
  });

  it("invalid: an empty square bracket inside round ones expands nothing", () => {
    assert.deepEqual(reportedAcronyms(en, "# Forecasts\n\nThe outlook (from Quay State []) has run. Compare the QSU numbers.\n"), ["QSU"]);
  });
});
