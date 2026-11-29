import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// A tutorial step: a heading that is an instruction (Open the Dashboard) and a first sentence that gives that
// instruction (Open the Kubernetes dashboard.). The reader is told to act, not handed the heading back. Self-written examples.

const echoes = (source: string): number => {
  const doc = buildDocument("a.md", source, en);
  return runRules(doc, loadRules(en.id), {}, false, "technical/readme").findings.filter((finding) => finding.rule === "heading-echo").length;
};

describe("heading-echo and a step that gives its heading's instruction", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: the first sentence gives the order the heading names", () => {
    assert.equal(echoes("## Open the Dashboard\n\nOpen the Kubernetes dashboard. You can do this two ways.\n"), 0);
    assert.equal(echoes("## Install the command line tool\n\nInstall the command line tool.\n"), 0);
  });

  it("invalid: a statement that restates the heading, or an order with another verb", () => {
    assert.equal(echoes("## Open the Dashboard\n\nThis section opens the dashboard.\n"), 1);
    assert.equal(echoes("## Open the Dashboard\n\nRead about how to open the dashboard.\n"), 1);
  });
});
