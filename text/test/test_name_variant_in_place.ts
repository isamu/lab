import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { spellsAcronym } from "../packages/chaff/src/detectors/acronym-capitals.ts";
import { isBesideOtherForm, isInCitedTitle } from "../packages/chaff/src/detectors/name-variant-in-place.ts";

// name-variant: two forms that the place explains: a cited title, two spellings listed side by side, "&". Self-written.

const variants = (source: string): readonly string[] => namedRuleRun("name-variant", source, en, "a.txt", "technical/spec").findings;

before(async () => {
  await en.prepare?.({ pos: true });
});

describe("isInCitedTitle", () => {
  const entry =
    '   [NOTE7]  Reed, A., "The Plan for Data\n              HarborNet Links", June 2020,\n              HarborNet Press.\n\nHarborNet is "open".\n';
  it("inside the quotes of an entry, across its lines", () => assert.equal(isInCitedTitle(entry, entry.indexOf("HarborNet")), true));
  it("not after the quotes, nor in the prose", () => {
    assert.equal(isInCitedTitle(entry, entry.indexOf("HarborNet Press")), false);
    assert.equal(isInCitedTitle(entry, entry.indexOf("open")), false);
  });
  it("curly quotes", () => {
    const curly = "[1] Reed, “The HarborNet Plan”, Harbor Press.";
    assert.equal(isInCitedTitle(curly, curly.indexOf("HarborNet")), true);
    assert.equal(isInCitedTitle(curly, curly.indexOf("Harbor Press")), false);
  });
});

describe("isBesideOtherForm", () => {
  const at = (source: string, form: string): boolean => isBesideOtherForm(source, source.lastIndexOf(form), ["and", "or"]);
  it("the same word in its other spelling, joined by a conjunction", () => {
    assert.equal(at("- X-DoorKey-Reset and X-Door-Key-Reset", "X-Door-Key-Reset"), true);
    assert.equal(at("- X-DoorKey-Reset and X-Door-Key-Reset", "Door-Key"), true);
  });
  it("not another word, another joiner or the start of a line", () => {
    assert.equal(at("- X-DoorKey-Reset and X-Door-Key-Limit", "X-Door-Key-Limit"), false);
    assert.equal(at("- DoorKey with Door-Key", "Door-Key"), false);
    assert.equal(at("Door-Key", "Door-Key"), false);
  });
});

describe("spellsAcronym: the bracket after the name", () => {
  const at = (source: string, word: string): boolean => spellsAcronym(source, source.indexOf(word), word);
  it("the name's capitals spell the bracket in order", () => {
    assert.equal(at("We use the Records of Boats with MachinE Sensors (RBMES) set.", "MachinE"), true);
  });
  it("not when they do not, or there is no bracket", () => {
    assert.equal(at("We use the Records of Boats with MachinE Sensors (RBMS) set.", "MachinE"), false);
    assert.equal(at("We use the MachinE Sensors set.", "MachinE"), false);
    assert.equal(at("We use the Machine Sensors (MS) set.", "Machine"), false);
  });
});

describe("name-variant: a form its place explains", () => {
  const PROSE = "HarborNet links the boats. HarborNet links the piers. HarborNet links the cranes.\n\n";

  it("is not reported in a cited title, and still is in the prose", () => {
    assert.deepEqual(variants(`${PROSE}[NOTE7]  Reed, A., "The Harbornet Plan", June 2020.\n`), []);
    assert.equal(variants(`${PROSE}We read the Harbornet plan.\n`).length, 1);
  });

  it("is not reported beside its other spelling, and still is alone", () => {
    assert.deepEqual(variants(`${PROSE}Clients write HarborNet and Harbornet today.\n`), []);
    assert.equal(variants(`${PROSE}Clients write Harbornet today.\n`).length, 1);
  });

  it("is not reported when only one form has the ampersand", () => {
    const office = "The Office of Harbor & Records is open. She studied Harbor Records in Leeds. He teaches Harbor Records too.\n";
    assert.deepEqual(variants(office), []);
  });
});
