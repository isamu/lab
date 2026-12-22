import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// have / did / to の後ろの、形を誤った不規則動詞（agreement-slip の perfect と auxiliary）。例文はすべて自作。

const RULES = loadRules("en");
const VARIANTS: ReadonlySet<string> = new Set(["perfect", "auxiliary"]);

const findingsOf = (source: string): string[] =>
  runRules(buildDocument("t.md", `${source}\n`, en), RULES, {}, true, "business/report")
    .findings.filter((finding) => finding.rule === "agreement-slip" && VARIANTS.has(String(finding.variant)))
    .map((finding) => `${String(finding.variant)} ${String(finding.values["word"])} -> ${String(finding.values["verb"])}`);

describe("agreement-slip — an irregular past form after have, did or to", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("invalid: a simple past after have, has or had", () => {
    assert.deepEqual(findingsOf("I had went home early."), ["perfect had went -> gone"]);
    assert.deepEqual(findingsOf("The manager has took the day off."), ["perfect has took -> taken"]);
    assert.deepEqual(findingsOf("We have ate there before."), ["perfect have ate -> eaten"]);
    assert.deepEqual(findingsOf("They should have went earlier."), ["perfect have went -> gone"]);
    assert.deepEqual(findingsOf("We had never began the work."), ["perfect had never began -> begun"]);
    assert.deepEqual(findingsOf("This post shows how we had took the cache offline."), ["perfect had took -> taken"]);
    assert.deepEqual(findingsOf("In March, the board had took a vote."), ["perfect had took -> taken"]);
    assert.deepEqual(findingsOf("The data indicated that costs had risen and that the error rate had showed some signs of falling."), [
      "perfect had showed -> shown",
    ]);
  });

  it("invalid: a past form after did or to", () => {
    assert.deepEqual(findingsOf("She did went to the meeting."), ["auxiliary did went -> go"]);
    assert.deepEqual(findingsOf("They didn't went home."), ["auxiliary didn't went -> go"]);
    assert.deepEqual(findingsOf("Our team didn't bought the licence."), ["auxiliary didn't bought -> buy"]);
    assert.deepEqual(findingsOf("We decided to went with the second offer."), ["auxiliary to went -> go"]);
    assert.deepEqual(findingsOf("I was able to wrote the summary."), ["auxiliary to wrote -> write"]);
  });

  it("valid: a past form that is also a noun or an adjective, and a participle after to", () => {
    assert.deepEqual(findingsOf("We had saw blades for sale."), []);
    assert.deepEqual(findingsOf("Move the draft to sent items."), []);
    assert.deepEqual(findingsOf("We had sent the files."), []);
    assert.deepEqual(findingsOf("We had gone home."), []);
  });

  it("valid: have or did with no subject opening its clause (inversion, ellipsis)", () => {
    assert.deepEqual(findingsOf("Had I known, I would have gone."), []);
    assert.deepEqual(findingsOf("Everyone who did went home early."), []);
    assert.deepEqual(findingsOf("Those who wanted to went home."), []);
    assert.deepEqual(findingsOf("He said he had, then went home."), []);
  });

  it("valid: have or did as the main verb of a clause with a moved object", () => {
    assert.deepEqual(findingsOf("Everything I had went into the business."), []);
    assert.deepEqual(findingsOf("The money the company had went to charity."), []);
    assert.deepEqual(findingsOf("The money that he had went to rent."), []);
    assert.deepEqual(findingsOf("What we did went well."), []);
  });

  it("valid: quoted speech, code and a capitalised auxiliary", () => {
    assert.deepEqual(findingsOf('He wrote, "I had went home," in his note.'), []);
    assert.deepEqual(findingsOf("The sample `we had went` fails the check."), []);
    assert.deepEqual(findingsOf("Did went appear in the list?"), []);
  });
});
