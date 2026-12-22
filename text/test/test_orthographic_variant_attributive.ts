import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { spacedAttributives } from "../packages/chaff/src/detectors/orthographic-variant-attributive.ts";

// orthographic-variant: a compound written with a hyphen before its noun everywhere else, spaced once in the same place.
// All examples are self-written.

const DETERMINERS = ["a", "an", "the", "all", "every", "your"];

const WORD = /\p{L}+/gu;

/** Every word read as a noun, so that the pure function's own conditions are what the cases vary. */
const allNouns = (text: string, start: number): Set<number> => new Set([...text.matchAll(WORD)].map((match) => start + match.index));

const spaced = (sentences: readonly string[]): string[] =>
  spacedAttributives(
    sentences.map((text, at) => ({ text, start: at * 1000, nouns: allNouns(text, at * 1000) })),
    DETERMINERS,
  ).map((slip) => `${slip.written}>${slip.other}@${slip.index}`);

describe("orthographic-variant: a spaced compound before its noun", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("reports the spaced form where the document hyphens the same compound before its noun", () => {
    assert.deepEqual(
      spaced(["All tax-exempt shops must sign up.", "As a tax-exempt shop, you keep records.", "Goods sent to a tax exempt shop abroad are free."]),
      ["tax exempt>tax-exempt@2016"],
    );
    assert.deepEqual(
      findingsOf("All tax-exempt shops must sign up.\n\nAs a tax-exempt shop, you keep records.\n\nGoods sent to a tax exempt shop abroad are free.\n"),
      ['"tax exempt" before a noun here, where the document writes "tax-exempt" there (2 times)'],
    );
  });

  it("does not report the predicate, an even split, or a compound the document never hyphens before a noun", () => {
    assert.deepEqual(spaced(["All tax-exempt shops must sign up.", "As a tax-exempt shop, you keep records.", "If you are tax exempt, say so."]), []);
    assert.deepEqual(spaced(["A tax-exempt shop pays less.", "A tax exempt shop pays less."]), []);
    assert.deepEqual(spaced(["Every well-known name is listed.", "Your well-known name and the well known name.", "The well known face."]), []);
    assert.deepEqual(spaced(["The tax rules are long.", "The tax office is near."]), []);
    assert.deepEqual(spaced([]), []);
  });

  it("does not report the spaced compound that is itself the noun", () => {
    assert.deepEqual(findingsOf("All third-party apps are listed.\n\nNo third-party code runs.\n\nWe may hand it to a third party acting for us.\n"), []);
    assert.deepEqual(spacedAttributives([{ text: "a tax exempt shop", start: 0, nouns: new Set() }], DETERMINERS), []);
  });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("orthographic-variant", source, en).findings;
