import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { instrumentDetailCommas, type DetailWords } from "../packages/chaff/src/detectors/instrument-detail-commas.ts";

// max-ten and the commas that set off the date and the parties' roles of a named agreement. Self-written text.

before(async () => {
  await en.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("max-ten", source, en, "a.md", "legal/contract", "normal").findings;

const WORDS: DetailWords = {
  dated: new Set(["dated"]),
  dateFillers: new Set(["as", "of"]),
  roleLeads: new Set(["as"]),
  amendments: new Set(["amended"]),
  months: new Set(["May", "August", "Sept"]),
};

/** The word before each comma the scan reads as part of a detail. */
const detailCommasOf = (sentence: string): string[] => {
  const tokens = buildDocument("a.md", `${sentence}\n`, en).sentences[0]?.tokens ?? [];
  return [...instrumentDetailCommas(tokens, (token) => token.surface === ",", WORDS)].sort((a, b) => a - b).map((at) => tokens[at - 1]?.surface ?? "");
};

const AGREEMENT =
  "The Loan Agreement means that certain Loan Agreement, dated as of August 4, 2017, among the Borrower, as borrower, Northfield Bank, N.A., as administrative agent, and the lenders party thereto, as amended by the First Amendment, dated May 2, 2018, and the Second Amendment, dated as of Sept. 13, 2019.\n";

describe("max-ten: the details of a named agreement", () => {
  it("does not count the commas around a date and a party's role", () => {
    assert.deepEqual(findingsOf(AGREEMENT), []);
  });

  it("reads a whole date after dated, written either way round, and the comma that closes it", () => {
    assert.deepEqual(detailCommasOf("The note, dated 4 May 2017, and the deed, dated as of May 4, 2017, were lost."), ["note", "2017", "deed", "4", "2017"]);
  });

  it("reads a role only as a short noun phrase after a name, closed by a comma", () => {
    assert.deepEqual(detailCommasOf("Northfield Bank, N.A., as administrative agent, and the Borrower, as borrower, and the Guarantor signed."), [
      ".",
      "agent",
      "Borrower",
      "borrower",
    ]);
    assert.deepEqual(detailCommasOf("The fee was paid, as it should be, and then, as agreed by the parties, the deal closed."), []);
    assert.deepEqual(detailCommasOf("The acts of New Hampshire, as a government, be alone binding."), []);
    assert.deepEqual(detailCommasOf("The winter sale, as last year, starts in the second week, and the flyers, as usual, go out early."), []);
    assert.deepEqual(detailCommasOf("The Agent, as the sole and exclusive administrative and collateral agent, signed."), []);
  });

  it("reads what amended an instrument, and the comma that closes it", () => {
    assert.deepEqual(detailCommasOf("The lease with the town, as amended, and the deed, as amended by Amendment No. 1, were lost."), [
      "town",
      "amended",
      "deed",
    ]);
    assert.deepEqual(detailCommasOf("The lease, as the town amended it, and the deed, amended in May, were lost."), []);
  });

  it("does not read a date that is not whole, nor a comma that dated does not follow", () => {
    assert.deepEqual(detailCommasOf("The letter, dated in May, and the note, dated last year, were lost."), []);
    assert.deepEqual(detailCommasOf("In May, 2017, the firm, which was small, grew."), []);
  });

  it("still counts the commas of the clauses around a date, and around a role that a verb follows", () => {
    const clauses =
      "When the Loan Agreement, dated as of August 4, 2017, was signed, the Borrower, as borrower, paid at once, although, as it happened, nobody asked, and then, slowly, it left, as it had planned, because, frankly, it was bored.\n";
    assert.deepEqual(findingsOf(clauses), ["10 commas in one sentence (limit 6)"]);
  });
});
