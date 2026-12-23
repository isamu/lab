import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { statedAt } from "../packages/chaff/src/detectors/acronym-statement.ts";

// undefined-acronym and letters a bracket or a comma defines with where (2*QSS bytes (where QSS is the size the receiver
// sets)): the clause says what the letters stand for, as a formula's key does, whether or not its words spell them. Self-written.

const stated = statedAt({ copulas: ["is", "is the"], alternatives: ["or"], leads: ["where"] });
const definedIn = (text: string, acronym: string): boolean => stated(text, acronym, text.lastIndexOf(acronym));

describe("statedAt: a where clause", () => {
  it("valid: where, the letters and is, after a round bracket or a comma", () => {
    assert.ok(definedIn("send 2*QSS bytes (where QSS is the size the receiver sets)", "QSS"));
    assert.ok(definedIn("send 2*QSS bytes, where QSS is the size the receiver sets.", "QSS"));
    assert.ok(definedIn("send 2*QSS bytes （where QSS is the size）", "QSS"));
  });

  it("invalid: where without a bracket or a comma before it, no copula after the letters, no leads", () => {
    assert.ok(!definedIn("the harbour where QSS is kept", "QSS"));
    assert.ok(!definedIn("send it (where QSS applies)", "QSS"));
    assert.ok(!definedIn("send it (where the QSS is the size)", "QSS"));
    assert.ok(!statedAt({ copulas: ["is"], alternatives: [] })("send it (where QSS is the size)", "QSS", 15));
  });
});

describe("undefined-acronym: a where clause", () => {
  it("valid: the letters a where clause defines are not reported", () => {
    const source = "# Acks\n\nSend 2*QSS bytes (where QSS is the size the receiver sets) to the LRK desk.\n";
    assert.deepEqual(reportedAcronyms(en, source), ["LRK"]);
  });

  it("valid: in a Japanese document that quotes the English clause", () => {
    const source = "# 応答\n\nSend 2*QSS bytes (where QSS is the size the receiver sets). LRKの窓口へ送ります。\n";
    assert.deepEqual(reportedAcronyms(ja, source), ["LRK"]);
  });

  it("invalid: letters a where clause only places are reported", () => {
    assert.deepEqual(reportedAcronyms(en, "# Acks\n\nSend it to the harbour where QSS is kept.\n"), ["QSS"]);
  });
});
