import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { codeWordsOf, lowercaseNameSlipsIn } from "../packages/chaff/src/detectors/name-variant-lowercase-name.ts";

// name-variant: a name the document writes in lower case, capitalised once inside a sentence. Self-written text.

const COINED = new Set(["zephyrctl", "brightkit"]);
const slips = (text: string, code: ReadonlySet<string> = COINED): string[] =>
  lowercaseNameSlipsIn(text, (word) => COINED.has(word), code).map((slip) => `${slip.name}>${slip.usual}@${String(slip.offset)}`);

const USES = "Install zephyrctl first. Run zephyrctl start, then zephyrctl status.\n";

describe("name-variant: a lower-case name capitalised inside a sentence", () => {
  it("reports the capitalised form between a lower-case word and a word not in title case", () => {
    assert.deepEqual(slips(`${USES}Stop the Zephyrctl daemon.\n`), ["Zephyrctl>zephyrctl@78"]);
    assert.deepEqual(slips(`${USES}Delete the Zephyrctl VM:\n`), ["Zephyrctl>zephyrctl@80"]);
  });

  it("does not report a sentence's first word, a title-case heading, a known word or a name with few lower-case uses", () => {
    assert.deepEqual(slips(`${USES}Zephyrctl stops the daemon.\n`), []);
    assert.deepEqual(slips(`${USES}# Hello Zephyrctl\n\n## Start the Zephyrctl Daemon\n`), []);
    assert.deepEqual(slips("Run the service. Restart the service. Stop the service. Open the Service object.\n", new Set(["service"])), []);
    assert.deepEqual(slips("Install brightkit. Run brightkit. Stop the Brightkit daemon.\n"), []);
    assert.deepEqual(slips(""), []);
  });

  it("does not report a coined word the document never writes as code", () => {
    assert.deepEqual(slips(`${USES}Stop the Zephyrctl daemon.\n`, new Set()), []);
  });

  it("codeWordsOf: the words in fenced blocks and between backticks", () => {
    assert.deepEqual([...codeWordsOf("Run `zephyrctl start` now.\n\n```shell\nzephyrctl stop\n```\nDone.")], ["zephyrctl", "start", "stop"]);
    assert.deepEqual([...codeWordsOf("No code here, _thee_ and thou.")], []);
    assert.deepEqual([...codeWordsOf("")], []);
  });

  it("does not report a capitalised form that is not the minority", () => {
    assert.deepEqual(slips(`${USES}Stop the Zephyrctl daemon. Open the Zephyrctl log.\n`), []);
  });
});
