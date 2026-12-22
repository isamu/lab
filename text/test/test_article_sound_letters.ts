import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { initialismHead, isLoneLetter, isSaidEitherWay } from "../packages/chaff/src/detectors/letter-read-word.ts";

// article-sound: words read by their letters. Self-written.

const found = (source: string): number => namedRuleRun("article-sound", `${source}\n`, en, "a.md", "technical/spec").findings.length;

before(async () => {
  await en.prepare?.({ pos: true });
});

describe("letter-read-word", () => {
  it("the head of an initialism with a short tail", () => {
    assert.equal(initialismHead("UUIDv"), "UUID");
    assert.equal(initialismHead("FTAv"), "FTA");
    assert.equal(initialismHead("APIs"), "API");
    assert.equal(initialismHead("UUID"), undefined);
    assert.equal(initialismHead("IPv"), undefined);
    assert.equal(initialismHead("USEful"), undefined);
    assert.equal(initialismHead(""), undefined);
  });
  it("a small letter on its own", () => {
    assert.equal(isLoneLetter("n"), true);
    assert.equal(isLoneLetter("N"), false);
    assert.equal(isLoneLetter("no"), false);
  });
  it("an enzyme's name that opens with consonants", () => {
    assert.equal(isSaidEitherWay("MstII"), true);
    assert.equal(isSaidEitherWay("NruI"), true);
    assert.equal(isSaidEitherWay("EcoRI"), false);
    assert.equal(isSaidEitherWay("McDonald"), false);
    assert.equal(isSaidEitherWay("Mr"), false);
  });
});

describe("article-sound: words read by their letters", () => {
  [
    "Make a UUIDv7 value here.",
    "We run an FTAv2 service.",
    "It works with an n-1 cluster.",
    "Cut it with an MstII digest.",
    "Take the mean of the eight a indices.",
  ].forEach((source) => {
    it(`valid: ${source}`, () => {
      assert.equal(found(source), 0);
    });
  });
  ["We run a FTAv2 service.", "It works with a n-1 cluster.", "We ate a apple today.", "We met an user today."].forEach((source) => {
    it(`invalid: ${source}`, () => {
      assert.equal(found(source), 1);
    });
  });
});

describe("article-sound: the letter A as a headword", () => {
  ["A Index\n\nA daily index of activity.", "A AMS\n\nArctic Air Mass"].forEach((source) => {
    it(`valid: ${JSON.stringify(source)}`, () => {
      assert.equal(found(source), 0);
    });
  });
  ["An User\n\nSomeone who signs in.", "A Index of the terms used here.", "A index\n\nA daily index of activity."].forEach((source) => {
    it(`invalid: ${JSON.stringify(source)}`, () => {
      assert.equal(found(source), 1);
    });
  });
});
