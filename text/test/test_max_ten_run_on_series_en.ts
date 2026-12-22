import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { runOnSeriesCommas } from "../packages/chaff/src/detectors/series-run-on.ts";

// max-ten on English: series whose items run on past a few words, set aside only where the commas that list are most of the
// sentence's. Self-written text, and two public-domain sentences (a US Supreme Court opinion and the BLS glossary).

before(async () => {
  await en.prepare?.({ pos: true });
});

const findingsOf = (sentence: string, level: "strict" | "normal" = "strict"): readonly string[] =>
  namedRuleRun("max-ten", `${sentence}\n`, en, "a.md", "legal/contract", level).findings;

const isClean = (sentence: string, level: "strict" | "normal" = "strict"): void => assert.deepEqual(findingsOf(sentence, level), []);
const isCounted = (sentence: string, count: number): void => assert.deepEqual(findingsOf(sentence), [`${count} commas in one sentence (limit 4)`]);

describe("max-ten: series whose items run on", () => {
  it("does not count a row of phrases that open with one preposition", () => {
    isClean(
      "From the review of this charter, which has been taken, it appears that the whole power of governing the college, of appointing and removing tutors, of fixing their salaries, of directing the course of study to be pursued by the students, and of filling up vacancies created in their own body, was vested in the trustees.",
      "normal",
    );
  });

  it("does not count a row of things that are pairs themselves", () => {
    isClean(
      "Total money earnings and selected money receipts, including wages and salaries, self_employment earnings, Social Security, retirement benefits, total money earnings and selected money receipts, rental and property money received, unemployment and workers' compensation and veterans' benefits, public assistance, supplemental security benefits, food stamps, regular contributions for support (e.g., alimony and child support payments), money from care of foster children, cash scholarships, fellowships, stipends not based on working, and meals and rent as pay.",
      "normal",
    );
  });

  it("does not count a row of things whose last item runs on", () => {
    isClean(
      "The fund, as agreed, shall pay for the running of the halls, medical, welfare, transport, legal or other services of any kind to the members and their families.",
    );
  });

  it("does not count a row of bare verbs, each with its object, under one modal", () => {
    isClean(
      "During the term, as agreed, the tenant shall not abandon any part of the site, adopt any rule about dogs, enter into any other lease, agree to any sale by the neighbours, or settle or drop any dispute over the wall.",
    );
  });

  it("does not count the commas between single bare verbs, even with no joining word before the last", () => {
    isClean(
      "The tenant may not, and may not let any guest, do anything that would slow the repairs, or stop, delay, block, seriously hinder the work of the builder, or in any way spoil the garden.",
    );
    isCounted(
      "The tenant may not, and may not let any guest, do anything that would slow the repairs, or stop, seriously hinder the work of the builder, or in any way spoil the garden.",
      5,
    );
  });

  it("does not count a row of predicates after a copula", () => {
    isClean(
      "The clerk may sell any chair to the extent that the chairs are surplus, broken, obsolete, unsafe, worn-out or no longer useful in the work of the club, as the board sees fit.",
    );
    isClean(
      "The rule covers every fund that is sponsored, maintained, required to be paid for, entered into by the firm or run for its staff, in each case, at any time.",
    );
  });

  it("adds the row's commas to those before numbered items", () => {
    isClean(
      "The notice would (a) require the club to breach, waive or amend any term of the lease, (b) stop the work on the roof, (c) require the club to pay a fee to the owner, (d) bind the members after the sale, or (e) harm the garden, as the owner knows.",
    );
  });
});

describe("max-ten: clauses that stand in a row stay counted", () => {
  it("counts every comma where the clause commas are as many as the row's", () => {
    isCounted(
      "If the report is late, as it was, the owner, who pays the staff, may sell the land, close the office or end the lease, but only, as agreed, in writing.",
      8,
    );
    isCounted("The fund, as agreed, shall, at once, pay for the halls, medical, welfare, transport, legal or other services of any kind, if asked.", 8);
  });

  it("counts a row of finite verbs: what happened, one clause after another", () => {
    isCounted(
      "During the term, as agreed, the tenant abandoned a part of the site, adopted a rule about dogs, entered into a lease, agreed to a sale by the neighbours, and settled or dropped a dispute over the wall.",
      6,
    );
  });

  it("counts an aside that gives examples, not the next item", () => {
    isCounted("The firm, as agreed, owns all rights in the maps, including, but not limited to, all plans and drafts of the hall, if any.", 6);
  });
});

const WORDS = {
  joiners: new Set(["and", "or", "nor"]),
  clauseOpeners: new Set(["who", "which", "if"]),
  leads: new Set(["and", "or", "nor", "the", "a", "an", "its", "their"]),
  copulas: new Set(["is", "are", "be"]),
  infinitives: new Set(["to"]),
  exampleOpeners: new Set(["including"]),
};
const MARKS = { opens: new Set(["("]), closes: new Set([")"]), quotes: new Set(['"']) };

/** The word before each comma the scan reads as part of a run-on series. */
const rowCommasOf = (sentence: string, words = WORDS): string[] => {
  const tokens = buildDocument("a.md", `${sentence}\n`, en).sentences[0]?.tokens ?? [];
  return [...runOnSeriesCommas(tokens, (token) => token.surface === ",", words, MARKS)].sort((a, b) => a - b).map((at) => tokens[at - 1]?.surface ?? "");
};

describe("runOnSeriesCommas", () => {
  it("reads a row of phrases by their preposition, and none across another or across a clause", () => {
    assert.deepEqual(rowCommasOf("They spoke of the school, of its teachers, and of the pupils."), ["school", "teachers"]);
    assert.deepEqual(rowCommasOf("They spoke at noon, of its teachers, and of the pupils."), ["teachers"]);
    assert.deepEqual(rowCommasOf("They spoke of the school, and of the pupils."), []);
    assert.deepEqual(rowCommasOf("They spoke of the school, of what she was, and of the pupils."), []);
    assert.deepEqual(rowCommasOf("They spoke of the school, of books to be read, and of the pupils."), ["school", "read"]);
  });

  it("reads the first thing of a row with its particle, not a preposition that waits for its object", () => {
    assert.deepEqual(rowCommasOf("We plan for a pay down, redemption or repayment of the loan."), ["down"]);
    assert.deepEqual(rowCommasOf("The shares are owned by, the firm or the bank of the town."), []);
    assert.deepEqual(rowCommasOf("We hold the land, claims on, and debts of the bank."), []);
  });

  it("does not read a pair joined after a comma, nor a last item that a verb follows", () => {
    assert.deepEqual(rowCommasOf("She sold the farm, and the house of the miller."), []);
    assert.deepEqual(rowCommasOf("After the storm, the farm and the house were dry."), []);
    assert.deepEqual(rowCommasOf("The firm agrees to sell the land, or settle the claim."), []);
    assert.deepEqual(rowCommasOf("The sale, the lease, and, at last, the deal closed."), []);
  });

  it("reads one word alone as an item whatever its tag, and an example as none", () => {
    assert.deepEqual(rowCommasOf("We need the clearances, permits, and consents of the office."), ["clearances", "permits"]);
    assert.deepEqual(rowCommasOf("They own the farm, including the barn, and the house of the miller."), []);
  });

  it("reads a quoted phrase as one thing and leaves the commas inside brackets and quotations out", () => {
    assert.deepEqual(rowCommasOf('The fee covers long sessions, "road shows" and meetings with the press.'), ["sessions"]);
    assert.deepEqual(rowCommasOf("The fee covers travel (by car, bus, or train), long stays and meetings with the press."), [")"]);
  });

  it("reads participles with no joining word only after a copula, and only when there are enough", () => {
    assert.deepEqual(rowCommasOf("The plan is sponsored, maintained, required by law, entered into by the firm."), ["sponsored", "maintained", "law"]);
    assert.deepEqual(rowCommasOf("The plan is sponsored, maintained, required by law."), []);
    assert.deepEqual(rowCommasOf("The plan that was established, maintained or financed by the firm ended."), ["established"]);
  });

  it("reads bare verbs only under a modal or an infinitive", () => {
    assert.deepEqual(rowCommasOf("The firm agrees to breach, waive or amend any term."), ["breach"]);
    assert.deepEqual(rowCommasOf("They abandon the site, adopt a rule, or enter into a lease."), []);
  });

  it("reads nothing in a language whose lexicon names no joining word, nor in an empty sentence", () => {
    assert.deepEqual(rowCommasOf("They spoke of the school, of its teachers, and of the pupils.", { ...WORDS, joiners: new Set<string>() }), []);
    assert.deepEqual(rowCommasOf(""), []);
  });
});
