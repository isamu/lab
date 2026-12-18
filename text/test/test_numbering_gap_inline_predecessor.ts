import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { predecessorWrittenInline, resumesOuterRun } from "../packages/chaff/src/structure/inline-predecessor.ts";
import type { LabelSpan } from "../packages/chaff/src/structure/unread-label.ts";

// numbering-gap where the numbers the tree read are not next to each other in the text: the number right before is written
// inside a line, a list stands between two sections, a wrapped line opens with a reference, or the numbers at line heads
// are versions. Every text is self-written.

const gapsOf = (source: string, genre = "legal/contract", path = "a.txt"): [unknown, unknown][] =>
  runRules(buildDocument(path, source, en), loadRules(en.id), {}, true, genre)
    .findings.filter((finding) => finding.rule === "numbering-gap")
    .map((finding) => [finding.values["previous"], finding.values["label"]]);

const labelAt = (source: string, label: string, ordinal: number, from = 0): LabelSpan => ({ label, ordinal, start: source.indexOf(label, from) });

describe("predecessorWrittenInline", () => {
  const cases: readonly (readonly [string, string, readonly [string, number], readonly [string, number], boolean])[] = [
    ["after a full stop", "2.1 Use. The club may use the hall. 2.2 Fees. The club pays.\n2.3 Keys.", ["2.1", 1], ["2.3", 3], true],
    ["after a full stop, letters", "(a) The club pays. (b) The hall opens.\n(c) Keys.", ["(a)", 1], ["(c)", 3], true],
    ["a new run opened inside a line", "(d) Keys.\nSection 4. Fees. (a) The club pays.\n(b) The hall opens.", ["(d)", 4], ["(b)", 2], true],
    ["an item after a semicolon", "(a) paint the hall; (b) move the piano; or\n(c) sell the chairs.", ["(a)", 1], ["(c)", 3], true],
    ["a table of contents, zeros kept", "Section 4.01 Fees 31 Section 4.02 Keys 32\nSection 4.03 Heat 33", ["Section 4.01", 1], ["Section 4.03", 3], true],
    ["a reference in a sentence", "(a) The club pays under clause (b) of the rules.\n(c) Keys.", ["(a)", 1], ["(c)", 3], false],
    ["a reference with its section", "2.1 The club pays as Section 2.2 says.\n2.3 Keys.", ["2.1", 1], ["2.3", 3], false],
    ["a reference with a letter after it", "2.1 See the note. 2.2(a) Applies here.\n2.3 Keys.", ["2.1", 1], ["2.3", 3], false],
    ["not written", "(a) The club pays.\n(c) Keys.", ["(a)", 1], ["(c)", 3], false],
    ["a bare number", "1 The club pays. 2 Chairs stay.\n3 Keys.", ["1", 1], ["3", 3], false],
    ["the first of a run has no number before it", "(c) Keys.\n(a) Fees.", ["(c)", 3], ["(a)", 1], false],
  ];
  cases.forEach(([name, source, [previous, from], [current, to], expected]) => {
    it(name, () => {
      const before = labelAt(source, previous, from);
      const after = { label: current, ordinal: to, start: source.lastIndexOf(current) };
      assert.equal(predecessorWrittenInline(source, before, after), expected);
    });
  });
});

describe("resumesOuterRun", () => {
  const source = "2.  Aims\n\n   1.  Rest\n   2.  Play\n\n3.  Terms\n\n5.  Keys\n";

  it("the section after an indented list goes on from the section before the list", () => {
    assert.equal(
      resumesOuterRun(source, { label: "2.", ordinal: 2, start: source.indexOf("2.  Play") }, { label: "3.", ordinal: 3, start: source.indexOf("3.  Terms") }),
      true,
    );
  });

  it("not when the section before it is missing, or stands at the same indentation", () => {
    const inner = { label: "2.", ordinal: 2, start: source.indexOf("2.  Play") };
    assert.equal(resumesOuterRun(source, inner, { label: "5.", ordinal: 5, start: source.indexOf("5.  Keys") }), false);
    assert.equal(
      resumesOuterRun(source, { label: "3.", ordinal: 3, start: source.indexOf("3.  Terms") }, { label: "3.", ordinal: 3, start: source.length }),
      false,
    );
  });
});

describe("numbering-gap: numbers the tree did not read", () => {
  const clauses = (inline: string): string =>
    [
      "Section 2.1. Use of the hall. (a) The club may use the hall on weekdays.",
      "",
      `(b) The club shall lock the doors. ${inline}`,
      "",
      "(d) The club shall return the keys.",
      "",
    ].join("\n");

  it("does not report a skip over a clause written after a full stop", () => {
    assert.deepEqual(gapsOf(clauses("(c) The club shall turn off the heating.")), []);
  });

  it("still reports the skip when the clause is missing or only mentioned", () => {
    assert.equal(gapsOf(clauses("")).length, 1);
    assert.equal(gapsOf(clauses("The fee is set out in clause (c) of the rules.")).length, 1);
  });

  it("does not compare versions at the head of wrapped lines", () => {
    const wrapped = (...numbers: string[]): string =>
      [
        ...numbers.flatMap((number) => ["The team says that the next release of the tool also supports", `${number} Also, the team worked on the site.`, ""]),
      ].join("\n");
    assert.deepEqual(gapsOf(wrapped("3.11", "3.11", "2.0", "9.6"), "business/meeting-notes"), []);
  });

  it("does not compare a reference that opens a wrapped line with the headings around it", () => {
    const spec = (last: string): string =>
      [
        "5.1.  Fields",
        "",
        "   Each field is one line.",
        "",
        "5.2.  Keys",
        "",
        "   The key keeps the behaviour it had in the part of the text from",
        "   Section 5.1.  For more on keys, ask the desk.",
        "",
        `${last}  Expiry`,
        "",
        "   The file expires.",
        "",
      ].join("\n");
    assert.deepEqual(gapsOf(spec("5.3."), "technical/spec"), []);
    assert.equal(gapsOf(spec("5.4."), "technical/spec").length, 1);
  });

  it("does not compare a section with the items of the list before it", () => {
    const spec = (last: string): string =>
      [
        "1.  Aims",
        "",
        "   The aims are:",
        "",
        "   1.  Rest at noon.",
        "",
        "   2.  Play at one.",
        "",
        "   3.  Sing at two.",
        "",
        `${last}  Terms`,
        "",
        "   A term is a word.",
        "",
      ].join("\n");
    assert.deepEqual(gapsOf(spec("2."), "technical/spec"), []);
  });
});
