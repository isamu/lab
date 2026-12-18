import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { firstItemStart } from "../packages/chaff/src/detectors/enumerated-items.ts";
import { semicolonListCuts } from "../packages/chaff/src/detectors/semicolon-list.ts";

// max-ten and a list inside a sentence whose numbered items end in semicolons. Self-written text.

before(async () => {
  await en.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("max-ten", source, en, "a.md", "legal/contract", "normal").findings;

const BRACKETS = { open: "(", close: ")" };

/** The text from each cut on, up to its first three words. */
const cutsIn = (text: string): string[] =>
  semicolonListCuts(
    text,
    [...text.matchAll(/;/gu)].map((match) => match.index),
    BRACKETS,
  )
    .toSorted((one, other) => one - other)
    .map((cut) => text.slice(cut).split(/\s+/u).slice(0, 3).join(" "));

const LEAD = "Except where, as the owner agrees, it is closed, and, in winter, when it snows, ";

describe("max-ten: a numbered list joined by semicolons", () => {
  it("counts the lead-in and the first item apart", () => {
    assert.deepEqual(
      findingsOf(`${LEAD}(i) the gate, when used, must, at night, be locked; (ii) the lamp must be lit; and (iii) the yard must be swept.\n`),
      [],
    );
  });

  it("still reports a lead-in, or a first item, that passes the limit alone", () => {
    const long = "the gate, when used, must, at night, be locked, and, if it sticks, oiled, with care";
    assert.equal(findingsOf(`The guard agrees that (i) ${long}; and (ii) the lamp must be lit.\n`).length, 1);
    assert.equal(
      findingsOf(`Except where, if asked, the owner, who may, in winter, refuse, agrees, (i) the gate is locked; and (ii) the lamp is lit.\n`).length,
      1,
    );
  });

  it("sets aside the commas before numbered items when they are most of one part's commas", () => {
    const inner =
      "(1) sell the van to anyone, if asked, at once, (2) lend the boat to anyone who asks, (3) paint the shed that it rents, as agreed by the owner, (4) move the tools that it found, (5) hire someone who drinks or (6) close";
    const other = "run, when asked, to the gate, and, if told, stop";
    assert.deepEqual(findingsOf(`The tenant shall not (a) ${other}; (b) ${inner}; or (c) leave.\n`), []);
  });

  it("cuts at a semicolon inside an item", () => {
    const rider = "unless, when it is seen, the owner, who pays for it, agrees";
    assert.deepEqual(
      findingsOf(
        `(i) the gate shall be locked; (ii) the shed, which leaks, shall stay dry, as agreed, and, if used, be swept; ${rider}; and (iii) the fee is paid.\n`,
      ),
      [],
    );
  });

  it("keeps a semicolon of running prose together, with a proviso or without", () => {
    const rider = "the tenant may, with notice, leave early, in which case the deposit, less costs, is returned";
    assert.equal(findingsOf(`Under clause (ii), ${rider}; provided, however, that, if the rooms are damaged, the landlord may keep it.\n`).length, 1);
    assert.equal(findingsOf(`Under clause (ii), ${rider}; unless, if asked, the landlord, in writing, refuses.\n`).length, 1);
  });

  it("does not cut one item's own comma-joined items apart", () => {
    const clauses = "(1) the gate is, and since May has been, locked, (2) the lamp, since May, has not failed, or, to our knowledge, flickered";
    assert.equal(findingsOf(`(a) ${clauses}; and (b) the yard is clean.\n`).length, 1);
  });
});

describe("semicolonListCuts", () => {
  it("cuts before the first item and at every semicolon outside brackets", () => {
    assert.deepEqual(cutsIn("We shall (i) wash; unless told; (ii) dry (cups; plates); and (iii) store."), [
      "(i) wash; unless",
      "; unless told;",
      "; (ii) dry",
      "; and (iii)",
    ]);
  });

  it("cuts nothing where no semicolon hands over to a numbered item", () => {
    assert.deepEqual(cutsIn("We wash; we dry; we store."), []);
    assert.deepEqual(cutsIn("We (i) wash, (ii) dry; then we store."), []);
    assert.deepEqual(cutsIn("We wash; (iv) is void."), []);
    assert.deepEqual(cutsIn(""), []);
  });

  it("looks for each list's first item within the item before it", () => {
    assert.deepEqual(cutsIn("(a) wash; (b) dry (1) cups; (2) plates."), ["(a) wash; (b)", "; (b) dry", "(1) cups; (2)", "; (2) plates."]);
  });

  it("does not take a list that opens later than one for a first item", () => {
    assert.deepEqual(cutsIn("We (ii) wash; and (iii) dry."), ["; and (iii)"]);
  });

  it("passes over a closing bracket with none open", () => {
    assert.deepEqual(cutsIn("1) We (a) wash; (b) dry."), ["(a) wash; (b)", "; (b) dry."]);
  });
});

describe("firstItemStart", () => {
  const text = "Under (a) we (i) wash; (ii) dry";
  it("finds the label counting one in the second label's numbering", () => {
    assert.equal(firstItemStart(text, BRACKETS, 0, text.indexOf("(ii)")), text.indexOf("(i)"));
  });

  it("finds none after it, or for a label that is not second", () => {
    assert.equal(firstItemStart(text, BRACKETS, text.indexOf("wash"), text.indexOf("(ii)")), undefined);
    assert.equal(firstItemStart(text, BRACKETS, 0, text.indexOf("(i)")), undefined);
    assert.equal(firstItemStart(text, BRACKETS, 0, 1), undefined);
  });
});
