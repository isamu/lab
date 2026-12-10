import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { properEndingSlipsIn } from "../packages/chaff/src/name-proper-ending.ts";

// name-variant: a name of capitalised words with a coined word, written two times or more, written once with one word's
// ending changed. Every text here is self-written.

const COINED: ReadonlySet<string> = new Set(["wxyz", "hollybrooks", "elmbrook", "hollybrook", "hollybrooke", "northfield", "salesforce", "westmarch"]);
const NAME_WORDS = {
  isCoined: (word: string): boolean => COINED.has(word),
  places: new Set(["Residences", "Hall"]),
  ordinary: new Set(["water", "utility", "utilities", "car", "rental", "rentals", "home", "furnishing", "furnishings", "steel", "slack"]),
};

const slips = (text: string): string[] => properEndingSlipsIn(text, NAME_WORDS).map(({ surface, usual }) => `${surface} / ${usual}`);

describe("name-variant: one word's ending changed in a repeated name", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("points at the plural last word of a three-word name written twice in the singular", () => {
    const text = "Elmbrook Water Utilities\n\nCall Elmbrook Water Utility today. The bill is from Elmbrook Water Utility.";
    assert.deepEqual(slips(text), ["Elmbrook Water Utilities / Elmbrook Water Utility"]);
  });

  it("points at the singular when the plural is the repeated form", () => {
    const text = "Thanks from Westmarch Home Furnishings. Pay Westmarch Home Furnishings monthly. Westmarch Home Furnishing will write.";
    assert.deepEqual(slips(text), ["Westmarch Home Furnishing / Westmarch Home Furnishings"]);
  });

  it("reads the slipped name inside a longer run of capitals", () => {
    const text = "Northfield Car Rental\n\nCall the Northfield Car Rentals Union Station branch. See you at Northfield Car Rental soon.";
    assert.deepEqual(slips(text), ["Northfield Car Rentals / Northfield Car Rental"]);
  });

  it("points at a coined word with a letter added at its end, in a two-word name", () => {
    const text = "For Rent: Hollybrook Residences\n\nHollybrook Residences is quiet.\n\nTo visit Hollybrooke Residences, call us.";
    assert.deepEqual(slips(text), ["Hollybrooke Residences / Hollybrook Residences"]);
  });

  it("leaves the plural of a two-word name: often a second thing", () => {
    assert.deepEqual(slips("Open Salesforce Report. Save Salesforce Report. List all Salesforce Reports."), []);
  });

  it("leaves a plural of a coined word in a two-word name, and an acronym as the only odd word", () => {
    assert.deepEqual(slips("Miss Hollybrook came. Miss Hollybrook left. All the Miss Hollybrooks smiled."), []);
    assert.deepEqual(slips("Grants For WXYZ Site budgets. Grants For WXYZ Site staff. Grants For WXYZ Sites in total."), []);
  });

  it("leaves the end of a coined word in a name that is not a place's: a given name tells two people apart", () => {
    assert.deepEqual(slips("Hollybrook Westmarch signed. Hollybrook Westmarch paid. Hollybrooke Westmarch was not there."), []);
  });

  it("leaves a company's name to the company forms", () => {
    const source =
      "Elmbrook Water Utility Inc. sends this bill. Elmbrook Water Utility Inc. reads the meter.\n\nElmbrook Water Utilities Ltd. is another company.\n";
    assert.deepEqual(namedRuleRun("name-variant", source, en).findings, []);
  });

  it("leaves the plural of a person's name: two name words, and the plural is people like that person", () => {
    assert.deepEqual(slips("Westmarch Fuller Slack wrote. Westmarch Fuller Slack wept. You Westmarch Fuller Slacks, listen."), []);
  });

  it("leaves a name with no coined word", () => {
    assert.deepEqual(slips("The Annual Financial Report is due. Send the Annual Financial Report. Two Annual Financial Reports were late."), []);
  });

  it("leaves two dictionary words that differ in their last letters", () => {
    assert.deepEqual(slips("Westmarch Steel Industries. Westmarch Steel Industries again. The Westmarch Steel Industrial site."), []);
  });

  it("leaves two forms written once each, and a variant written twice", () => {
    assert.deepEqual(slips("Elmbrook Water Utility and Elmbrook Water Utilities."), []);
    assert.deepEqual(slips("Elmbrook Water Utility, Elmbrook Water Utility, Elmbrook Water Utilities, Elmbrook Water Utilities."), []);
  });

  it("leaves a name that differs in more than one word", () => {
    assert.deepEqual(slips("Elmbrook Water Utility. Elmbrook Water Utility. Elmbrook Gas Utilities."), []);
  });

  it("reports it through the rule, with the dictionary telling the coined word", () => {
    const source =
      "Elmbrook Water Utilities\n\nPlease contact Elmbrook Water Utility if you have a question.\n\nThis bill is prepared by Elmbrook Water Utility.\n";
    const found = namedRuleRun("name-variant", source, en).findings;
    assert.equal(found.length, 1);
    assert.match(found[0] ?? "", /Elmbrook Water Utilities.*Elmbrook Water Utility/u);
  });

  it("does not report a repeated name of dictionary words through the rule", () => {
    const source = "Customer Service Teams\n\nAsk Customer Service Team members. The Customer Service Team replies.\n";
    assert.deepEqual(namedRuleRun("name-variant", source, en).findings, []);
  });
});
