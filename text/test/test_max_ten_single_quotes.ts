import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { singleQuotedCommas } from "../packages/chaff/src/detectors/single-quoted-commas.ts";

// max-ten and the commas inside a quotation marked with straight single quotes. The court opinions quoted are US Supreme
// Court opinions (public domain); the rest is self-written.

before(async () => {
  await en.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("max-ten", source, en, "a.md", "legal/judgment", "normal").findings;

/** The surfaces of the commas the scan reads as quoted, each with the word before it. */
const quotedCommasOf = (sentence: string): string[] => {
  const tokens = buildDocument("a.md", `${sentence}\n`, en).sentences[0]?.tokens ?? [];
  return [...singleQuotedCommas(tokens, (token) => token.surface === ",")].map((at) => tokens[at - 1]?.surface ?? "");
};

const TITLES =
  "The code has eight articles entitled (1) 'purposes,' (2) 'definitions,' (3) 'hours,' (4) 'wages,' (5) 'general labor provisions,' (6) 'administration,' (7) 'trade practice provisions,' and (8) 'general.'\n";

const STATEMENT =
  "The government's announcement that, by reason of the elimination of this paragraph, the government 'cannot, and therefore it does not intend to, prosecute petitioners or other producers of oil in Texas, criminally or otherwise, for exceeding, at any time prior to September 25, 1934, the quotas of production assigned to them under the laws of Texas,' but that, if 'petitioners, or other producers, produce in excess of such quotas after September 25, 1934, the government intends to prosecute them,' cannot avail to import into the present case the amended provision of that date.\n";

describe("max-ten: commas inside a quotation in straight single quotes", () => {
  it("does not count the commas of quoted titles, each closed after its own comma", () => {
    assert.deepEqual(findingsOf(TITLES), []);
  });

  it("does not count the commas of a quoted statement, but still counts the writer's own", () => {
    assert.deepEqual(findingsOf(STATEMENT), []);
    assert.deepEqual(quotedCommasOf("He said, as we left, that 'we, the staff, agree,' and then, at noon, he went home."), ["we", "staff"]);
  });

  it("counts the writer's comma that American punctuation puts inside the closing quote", () => {
    const act =
      "It has been already stated, that the act 'to amend the charter, and enlarge and improve the corporation of Dartmouth College,' increases the number of trustees to twenty-one, gives the appointment of the additional members to the executive of the state, and creates a board of overseers, to consist of twenty-five persons, of whom twenty-one are also appointed by the executive of New Hampshire, who have power to inspect and control the most important acts of the trustees.\n";
    assert.deepEqual(findingsOf(act), ["7 commas in one sentence (limit 6)"]);
    assert.deepEqual(quotedCommasOf("The code lists (1) 'hours,' (2) 'wages,' and 'general, labor,' 'fees.'"), ["hours", "general", "labor"]);
  });

  it("reads an apostrophe as no quotation: possessives and a plural possessive leave every comma counted", () => {
    const possessive = "The firm's lawyers, the clients' agents, and the court's clerk, who had come early, met, talked, argued, and, at last, agreed.\n";
    assert.deepEqual(findingsOf(possessive), ["7 commas in one sentence (limit 6)"]);
    assert.deepEqual(quotedCommasOf("The students' rooms, the staff's desks, and the dean's office, as it happens, were full, loud, and hot."), []);
  });

  it("does not read a quotation that closes without its own punctuation, nor one that never closes", () => {
    assert.deepEqual(quotedCommasOf("The word 'yes' came, then, after a pause, the word 'no' came."), []);
    assert.deepEqual(quotedCommasOf("He wrote 'tis late, and then, after a pause, he left."), []);
  });
});
