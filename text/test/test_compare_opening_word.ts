import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { readMarkdown } from "../packages/chaff/src/markdown-read.ts";
import { extractFacts } from "../packages/chaff/src/compare/extract.ts";

// An ordinary word that only opens a sentence, a list item or a label's text is not a name, so a rewrite that drops or
// moves it keeps every fact. Every text here is written for the test.

const namesOf = (source: string): string[] => {
  const doc = buildDocument("a.md", source, en, { jargon: [], requiredSections: [], names: [] });
  return extractFacts({ doc, root: readMarkdown(doc.source).root, structure: en.structure, names: [] })
    .atoms.filter((atom) => atom.kind === "name")
    .map((atom) => atom.text);
};

before(async () => {
  await en.prepare?.({ pos: true });
});

describe("compare: an ordinary word that opens a text is not a name", () => {
  const words: readonly string[] = [
    "- **Rinse your bike** with plain water.",
    "- Notifications when tasks change",
    "Reflectors that move catch an eye.",
    "- **Dropped by the old tool:** Optional subscription to a monthly report.",
    "**Pros:** No monthly fees.",
    "**Cons:** Ongoing subscription costs.",
    "You're aiming for a finer grind.",
    "You’re aiming for a finer grind.",
    "That's fine.",
  ];
  words.forEach((source) => {
    it(source, () => {
      assert.deepEqual(namesOf(source), []);
    });
  });
});

describe("compare: a name in the same place stays a name", () => {
  const names: readonly (readonly [string, readonly string[]])[] = [
    ["Owner: Grace", ["Grace"]],
    ["Owner: Grace from finance", ["Grace"]],
    ["Owner: Grace, on Fridays", ["Grace", "Fridays"]],
    ["Boston hosts the meeting.", ["Boston"]],
    ["Boston's plan won.", ["Boston"]],
    ["Karen A. Holt, vice president", ["Karen", "Holt"]],
    ["Sputnik 1 went up first.", ["Sputnik"]],
    ["Saturday mornings are quiet.", ["Saturday"]],
    ["Hours: October mornings only", ["October"]],
  ];
  names.forEach(([source, expected]) => {
    it(source, () => {
      assert.deepEqual(namesOf(source), expected);
    });
  });

  it("a word the document also capitalises in the middle of a sentence", () => {
    assert.deepEqual(namesOf("Horizontal pipes are sold by Horizontal."), ["Horizontal", "Horizontal"]);
  });
});
