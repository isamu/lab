import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { enumeratedItemStarts, withoutItemSeparators } from "../packages/chaff/src/detectors/enumerated-items.ts";
import type { Lexicon, Sentence, Token } from "../packages/chaff/src/plugin.ts";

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

const BRACKETS: Lexicon = [
  { pattern: "(", group: "open" },
  { pattern: ")", group: "close" },
];

/** A sentence at `offset` in its document, with a token for each comma. */
const sentenceOf = (text: string, offset = 10): { sentence: Sentence; commas: Token[] } => {
  const commas = [...text.matchAll(/,/gu)].map((match) => ({
    span: { start: offset + match.index, end: offset + match.index + 1 },
    surface: ",",
    pos: "PUNCT",
  }));
  return { sentence: { span: { start: offset, end: offset + text.length }, text, tokens: commas }, commas };
};

const keptCount = (text: string, lexicon: Lexicon = BRACKETS): number => {
  const { sentence, commas } = sentenceOf(text);
  return withoutItemSeparators(sentence, commas, lexicon).length;
};

describe("withoutItemSeparators", () => {
  it("sets aside the commas handing over to the next item, after and or or too, when they are most of the commas", () => {
    assert.equal(keptCount("It may, if asked, (a) buy, (b) sell, (c) lend, (d) borrow, or (e) give."), 1);
    assert.equal(keptCount("It holds (1) one, and (2) two, and (3) three."), 0);
  });

  it("keeps every comma when the item commas are half or fewer", () => {
    assert.equal(keptCount("It may, if asked, (a) buy, and, if told, (b) sell."), 5);
    assert.equal(keptCount("It may, if asked, and, if told, (a) buy, (b) sell."), 5);
  });

  it("keeps a comma that does not stand right before an item", () => {
    assert.equal(keptCount("It may (a) buy, sell, (b) lend, (c) borrow, or (d) give."), 1);
  });

  it("keeps every comma with no run of labels, an empty sentence, or a lexicon without brackets", () => {
    assert.equal(keptCount("It may (a) buy, sell, lend, give."), 3);
    assert.equal(keptCount(""), 0);
    assert.equal(keptCount("It may, (a) buy, (b) sell, (c) lend.", []), 3);
    assert.equal(keptCount("It may, (a) buy, (b) sell, (c) lend.", [{ pattern: "(", group: "open" }]), 3);
  });

  it("counts the commas of a series with the item commas, for and against", () => {
    const keptWithSeries = (text: string, inSeries: readonly number[]): number => {
      const { sentence, commas } = sentenceOf(text);
      return withoutItemSeparators(sentence, commas, BRACKETS, (token) => inSeries.includes(commas.indexOf(token))).length;
    };
    const text = "It may, if asked, and, if told, (a) buy, (b) sell.";
    assert.equal(keptWithSeries(text, []), 5);
    assert.equal(keptWithSeries(text, [2]), 2);
    assert.equal(keptWithSeries("One, two, three, four.", [0]), 3);
    assert.equal(keptWithSeries("One, two, three, four.", [0, 1]), 1);
  });
});
