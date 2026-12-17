import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// max-ten on English: the commas that cut one sentence into pieces. Self-written text.

const RULE = "max-ten";

before(async () => {
  await en.prepare?.({ pos: true });
});

const findingsOf = (source: string, level: "strict" | "normal" = "normal"): readonly string[] =>
  namedRuleRun(RULE, source, en, "a.md", "business/report", level).findings;

const CUT = "When the train stopped, after a long delay, the guard, who had been waiting, stepped out, looked around, and, seeing nobody, waved us on.\n";

describe("max-ten: English commas in one sentence", () => {
  it("reports a sentence cut by seven commas, not one cut by six", () => {
    assert.deepEqual(findingsOf(CUT), ["7 commas in one sentence (limit 6)"]);
    const six = "When the train stopped, after a long delay, the guard, who had been waiting, stepped out, looked around, and waved us on.\n";
    assert.deepEqual(findingsOf(six), []);
  });

  it("counts each sentence on its own", () => {
    assert.deepEqual(findingsOf("When the train stopped, after a delay, the guard stepped out. Then, seeing nobody, he waved, smiled, and left.\n"), []);
  });

  it("does not count the commas of a series closed by and, or or nor", () => {
    assert.deepEqual(findingsOf("We sell apples, pears, plums, cherries, grapes, figs, and dates at the market on Sunday.\n", "strict"), []);
    assert.deepEqual(findingsOf("The grant may sustain, construct, repair, improve, rehabilitate, modernize, or relocate the towers.\n", "strict"), []);
    assert.deepEqual(findingsOf("Bring a hat, warm socks, a map, a torch, spare food, a whistle and a phone on every walk.\n", "strict"), []);
  });

  it("does not read short clauses as a series: an item opening with which or who is an aside", () => {
    const asides =
      "Although the report was late, the manager, who had asked for it twice, read it anyway, marking the errors in red, which took an hour, and then, before the meeting, sent it back.\n";
    assert.deepEqual(findingsOf(asides), ["8 commas in one sentence (limit 6)"]);
  });

  it("does not count a comma from a noun to the next noun, past the words that lead it", () => {
    assert.deepEqual(findingsOf("The kit holds the tent, the stove, the old maps, a rope, some lamps, their food.\n", "strict"), []);
  });

  it("counts the commas around a lone joining word: it opens an aside, not the last item of a series", () => {
    const interrupted = "He paused, and, after a moment, he spoke, quietly, to the room, which had gone silent.\n";
    assert.deepEqual(findingsOf(interrupted, "strict"), ["6 commas in one sentence (limit 4)"]);
  });

  it("does not count a list of short noun items that no joining word closes", () => {
    assert.deepEqual(
      findingsOf("Write it for the north, the south of England, the far west, north Wales, western Europe, the coast, east Asia.\n", "strict"),
      [],
    );
  });

  it("does not count the commas after a colon, or inside brackets", () => {
    const colon = "The plan has three stages: first, we sort the boxes, then, if time allows, we label them, and finally, at noon, we ship.\n";
    assert.deepEqual(findingsOf(colon, "strict"), []);
    const brackets = "The trip (which, as noted, ran late, because, sadly, the bus, an old one, broke down) ended well.\n";
    assert.deepEqual(findingsOf(brackets, "strict"), []);
  });

  it("does not count the commas inside a quotation, after one, or between bracketed references", () => {
    const quoted =
      'The act substituted "having knowingly entered" for "knowingly enters", "obtained" for "obtains", "used" for "uses", "sold" for "sells", "gave" for "gives", "took" for "takes", and "kept" for "keeps" in each place.\n';
    assert.deepEqual(findingsOf(quoted, "strict"), []);
    const spoken =
      '"When the rain stops, which it will, if it ever does, we will, I think, walk to the station, which is far, and then, with luck, catch the last train," she said.\n';
    assert.deepEqual(findingsOf(spoken, "strict"), []);
    const references = "Act 12, §4(b)(1), (3), (5), formerly §9(b)(1), (3), (5), as renumbered by Act 30, §2(c)(4), added par. (7).\n";
    assert.deepEqual(findingsOf(references), []);
  });

  it("does not count a comma next to an item with no words, where code was taken out", () => {
    const code =
      "The service answers on `alpha.example`, `beta.example`, `gamma.example`, `delta.example`, `epsilon.example`, `zeta.example`, `eta.example`.\n";
    assert.deepEqual(findingsOf(code, "strict"), []);
  });

  it("counts each enumerated item after a semicolon on its own, and still reports an item over the limit", () => {
    const items =
      "The tenant shall (i) pay, on the first day, the rent, in cash; (ii) keep, at its own cost, the rooms, the hall, clean; (b) repair, within a week, any damage; (3) return, at the end, the keys.\n";
    assert.deepEqual(findingsOf(items), []);
    const joined =
      "The tenant shall (i) pay, on the first day, the rent, in cash; (ii) keep, at its own cost, every day, the rooms clean; and (iii) repair, within a week, at once, any damage, however caused.\n";
    assert.deepEqual(findingsOf(joined, "strict"), []);
    const long =
      "The tenant shall (i) pay the rent; (ii) keep, at its own cost, and, if asked, with care, the rooms, the hall, and, where it can, the yard, clean.\n";
    assert.deepEqual(findingsOf(long), ["8 commas in one sentence (limit 6)"]);
  });

  it("does not count the commas between the items of a list numbered inside the sentence, when they are most of its commas", () => {
    const list =
      "The fund may, if the board agrees, (a) buy land that is offered, (b) sell what it has bought, (c) lend to those who have asked, (d) borrow when rates are low, (e) build where it is allowed, or (f) give to the town.\n";
    assert.deepEqual(findingsOf(list), []);
    const lettered =
      "The records may be withheld, in part, only if their release (A) could be expected to harm an inquiry, (B) would deny a person a fair hearing, (C) could be expected to invade a person's privacy, (D) would reveal how inquiries are run, or (E) could put a life at risk.\n";
    assert.deepEqual(findingsOf(lettered, "strict"), []);
  });

  it("counts every comma of a numbered list when clause and aside commas are the most, or the labels do not run on", () => {
    const asides =
      "The seller shall give the buyer such help as it asks for, including (i) sending, within ten days, the records it holds, (ii) meeting, when asked, with its lenders, (iii) answering, in writing, each question it raises, and (iv) signing, before the closing, the papers it needs.\n";
    assert.deepEqual(findingsOf(asides), ["7 commas in one sentence (limit 6)"]);
    const notRunning =
      "The fund may, if the board agrees, (a) buy land that is offered, (c) sell what it has bought, (e) lend to those who have asked, (g) borrow when rates are low, (j) build where it is allowed, or (m) give to the town.\n";
    assert.deepEqual(findingsOf(notRunning), ["7 commas in one sentence (limit 6)"]);
  });

  it("counts each defined term after a semicolon on its own", () => {
    const terms =
      "In this Act “tenant” means, unless stated, the person who, in law, holds the lease; “landlord” means, in turn, the person who, as owner, grants it, or, if dead, his heir.\n";
    assert.deepEqual(findingsOf(terms), []);
  });

  it("does not split at a semicolon that opens a proviso", () => {
    const proviso =
      "The tenant may, with notice, leave early, in which case the deposit, less costs, is returned; provided, however, that, if the rooms are damaged, the landlord may keep it.\n";
    assert.deepEqual(findingsOf(proviso), ["9 commas in one sentence (limit 6)"]);
  });
});
