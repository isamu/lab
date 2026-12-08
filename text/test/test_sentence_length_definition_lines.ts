import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { definitionLineParts } from "../packages/chaff/src/detectors/sentence-parts.ts";

// max-sentence-length and a legend written one term per line (Term = what it means) with no stop at the line ends: the
// splitter runs the lines into one sentence, so each line is measured as one. Self-written text.

before(async () => {
  await en.prepare?.({ pos: true });
});

const enFindings = (source: string): readonly string[] => namedRuleRun("max-sentence-length", `${source}\n`, en, "a.md", "business/email").findings;

const LEGEND = [
  "Open Orders = orders taken from shops, wholesalers and the website this month",
  "Late Orders = open orders that have waited longer than the promised five days",
  "Returns = goods sent back by a customer for a refund or a different size",
  "“OTD” = On-Time Delivery – the share of orders that reached the customer by the promised day.",
].join("\n");

describe("a legend of definition lines", () => {
  it("reads each line as one part; the last may close with a stop", () => {
    assert.deepEqual(definitionLineParts(LEGEND), LEGEND.split("\n"));
    assert.deepEqual(enFindings(`# Orders\n\n${LEGEND}`), []);
  });

  it("still reports one definition that is too long by itself", () => {
    const long = `${LEGEND.split("\n").slice(0, 2).join("\n")}\nBackorders = orders for goods that are out of stock in every warehouse and that the supplier has not yet promised to send again`;
    assert.deepEqual(enFindings(`# Orders\n\n${long}`), ["This sentence runs 24 words (limit 18)"]);
  });

  it("does not read a line closed by a stop before the last, prose, or a single line, as a legend", () => {
    const closed = ["Open Orders = orders taken from shops this month.", "Late Orders = open orders that have waited too long"].join("\n");
    assert.equal(definitionLineParts(closed), undefined);
    const prose = [
      "We worked out that the total = the sum of the open orders and the late orders, and then we",
      "checked it against the figures sent by the shops, the wholesalers and the website last month.",
    ].join("\n");
    assert.equal(definitionLineParts(prose), undefined);
    assert.equal(enFindings(prose).length, 1);
    assert.equal(definitionLineParts("Returns = goods sent back by a customer"), undefined);
  });
});
