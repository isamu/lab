import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { enumeratedItemStarts } from "../packages/chaff/src/detectors/enumerated-items.ts";

// Where the items of a list written inside a sentence open: bracketed labels that run on, one up, in one numbering.

const PARENS = { open: "(", close: ")" };

const labelsAt = (text: string): string[] => enumeratedItemStarts(text, PARENS).map((at) => text.slice(at, text.indexOf(")", at) + 1));

describe("enumeratedItemStarts", () => {
  it("finds the items of a Roman, a letter and an Arabic numbering", () => {
    assert.deepEqual(labelsAt("It covers (i) parts, (ii) labour, and (iii) travel."), ["(i)", "(ii)", "(iii)"]);
    assert.deepEqual(labelsAt("Either (a) the buyer pays or (b) the seller waives."), ["(a)", "(b)"]);
    assert.deepEqual(labelsAt("Send (A) the form, (B) the fee and (C) a photo."), ["(A)", "(B)", "(C)"]);
    assert.deepEqual(labelsAt("Bring (1) a map, (2) a torch, (3) food."), ["(1)", "(2)", "(3)"]);
    assert.deepEqual(labelsAt("(I) the first, (II) the second."), ["(I)", "(II)"]);
  });

  it("finds a run that does not start at one, and runs nested in each other", () => {
    assert.deepEqual(labelsAt("Also (iv) fees, (v) costs and (vi) taxes."), ["(iv)", "(v)", "(vi)"]);
    const nested = "There are (i) shares, (ii) options, of which (1) some vest and (2) some lapse, and (iii) warrants.";
    assert.deepEqual(labelsAt(nested), ["(i)", "(ii)", "(1)", "(2)", "(iii)"]);
    assert.deepEqual(labelsAt("Rows (x), (xi) and (xii) stay."), ["(x)", "(xi)", "(xii)"]);
  });

  it("keeps a label repeated by a slip in the run", () => {
    assert.deepEqual(labelsAt("Not (1) tools, (2) parts, (2) kits, or (3) boxes."), ["(1)", "(2)", "(2)", "(3)"]);
  });

  it("does not take a lone label, or labels that do not follow on, for items", () => {
    assert.deepEqual(labelsAt("As set out in clause (iv), the buyer pays."), []);
    assert.deepEqual(labelsAt("The securities in clauses (i) to (v) are listed."), []);
    assert.deepEqual(labelsAt("See (a) and (c) of the schedule."), []);
    assert.deepEqual(labelsAt("Under (2) the fee is due, unlike (1)."), []);
  });

  it("does not take a label written against a word or a bracket for an item", () => {
    assert.deepEqual(labelsAt("Under Section 3.2(a) and Section 3.2(b) the fee is due."), []);
    assert.deepEqual(labelsAt("The list ((1) one, (2) two) is short."), []);
  });

  it("finds nothing in a sentence without labels, an empty one, or one with other brackets", () => {
    assert.deepEqual(labelsAt("No labels here, at all."), []);
    assert.deepEqual(labelsAt(""), []);
    assert.deepEqual(labelsAt("A note (see below) and (more) text (ab) (ac)."), []);
    assert.deepEqual(enumeratedItemStarts("（1）一つ、（2）二つ", PARENS), []);
  });

  it("does not read a word in brackets as a Roman numeral it is not", () => {
    assert.deepEqual(labelsAt("Tick (iiii) or (iiiii) boxes."), []);
    assert.deepEqual(labelsAt("Pick (vv) or (vvi)."), []);
  });
});
