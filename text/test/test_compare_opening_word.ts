import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { readMarkdown } from "../packages/chaff/src/markdown-read.ts";
import { extractFacts } from "../packages/chaff/src/compare/extract.ts";
import { nameSpans } from "../packages/chaff/src/compare/proper-nouns.ts";
import { outcomeOf } from "../packages/chaff/src/compare/outcome.ts";
import type { Extraction } from "../packages/chaff/src/compare/atom.ts";
import type { ProseDocument } from "../packages/chaff/src/plugin.ts";

// A common word that only opens a sentence or a label's text is not a name when the other document writes it in lower
// case. Without that, it is reported: many names are also words. Every text here is written for the test.

const documentOf = (source: string): ProseDocument => buildDocument("a.md", source, en, { jargon: [], requiredSections: [], names: [] });

const factsOf = (source: string): Extraction => {
  const doc = documentOf(source);
  return extractFacts({ doc, root: readMarkdown(doc.source).root, structure: en.structure, names: [] });
};

const namesOf = (source: string): string[] =>
  factsOf(source)
    .atoms.filter((atom) => atom.kind === "name")
    .map((atom) => atom.text);

type NameChanges = { readonly dropped: readonly string[]; readonly added: readonly string[] };

const nameChanges = (original: string, rewrite: string): NameChanges => {
  const outcome = outcomeOf({ path: "a.md", extraction: factsOf(original) }, { path: "b.md", extraction: factsOf(rewrite) });
  const names = (changes: typeof outcome.dropped): string[] => changes.filter((change) => change.kind === "name").map((change) => change.text);
  return { dropped: names(outcome.dropped), added: names(outcome.added) };
};

const NONE: NameChanges = { dropped: [], added: [] };

/** Rewrites that keep every fact: the word opens a text in one document and is in lower case in the other. */
const SAME_FACTS: readonly (readonly [string, string, string])[] = [
  ["- **Rinse your bike** with plain water.", "After a wet ride, rinse your bike with plain water.", "Rinse"],
  ["- Notifications when tasks change", "It sends notifications when tasks change.", "Notifications"],
  ["**Cons:** Ongoing subscription costs.", "The downside is the ongoing subscription costs.", "Ongoing"],
];

/** Names that are also words, or look like a plural or a contraction, where a word would take a capital too. */
const LOST_NAMES: readonly (readonly [string, string])[] = [
  ["James often travels.", "James"],
  ["Owner: Grace only.", "Grace"],
  ["Amazon workers voted.", "Amazon"],
  ["Ford employees voted.", "Ford"],
  ["Chrome users complained.", "Chrome"],
  ["Product: Windows users only.", "Windows"],
  ["Paris residents voted.", "Paris"],
  ["Brooks often travels.", "Brooks"],
  ["Wales residents voted.", "Wales"],
  ["August sales rose.", "August"],
  ["Hours: March mornings only.", "March"],
  ["Saturday mornings are quiet.", "Saturday"],
  ["Fridays only.", "Fridays"],
  ["A'ja scored twice.", "A'ja"],
  ["We hired A’isha.", "A’isha"],
  ["We use PROS.", "PROS"],
  ["PROS announced earnings.", "PROS"],
  ["We hired Pros.", "Pros"],
];

before(async () => {
  await en.prepare?.({ pos: true });
});

describe("compare: a common word that opens a text", () => {
  SAME_FACTS.forEach(([one, other, word]) => {
    it(`${one} ⇄ ${other}`, () => {
      assert.deepEqual(nameChanges(one, other), NONE);
      assert.deepEqual(nameChanges(other, one), NONE);
      assert.deepEqual(nameChanges(one, "Dry the chain.").dropped, [word], "without the word in the other document it is reported");
    });
  });

  it("is a name when its document also capitalises it in the middle of a sentence", () => {
    assert.deepEqual(nameChanges("Horizontal pipes last. We buy from Horizontal.", "We buy horizontal pipes.").dropped, ["Horizontal", "Horizontal"]);
  });

  it("is a name in the middle of a sentence, whatever the other document writes", () => {
    assert.deepEqual(nameChanges("We asked Grace about it.", "We asked for a grace period.").dropped, ["Grace"]);
  });
});

describe("compare: a name that opens a text is reported when it goes", () => {
  LOST_NAMES.forEach(([source, name]) => {
    it(source, () => {
      assert.deepEqual(nameChanges(source, "Nothing else changed.").dropped, [name]);
    });
  });
});

/** Text in the other document that only looks like the name in lower case. */
const NO_EVIDENCE: readonly (readonly [string, string, string])[] = [
  ["Don often travels. We never travel.", "We don't travel.", "Don"],
  ["Don often travels. We never travel.", "We don’t travel.", "Don"],
  ["James often travels.", "We write to james_smith.", "James"],
  ["James often travels.", "We read james.example.", "James"],
  ["We hired Pros: he starts today.", "We hired him: he starts today.", "Pros"],
  ["Who did we hire? Pros.", "Who did we hire? Him.", "Pros"],
  ["eBay users complained. eBay users voted.", "eBay users voted.", "eBay"],
];

describe("compare: what is not the word in lower case", () => {
  NO_EVIDENCE.forEach(([one, other, name]) => {
    it(`${one} → ${other}`, () => {
      assert.deepEqual(nameChanges(one, other).dropped, [name]);
      assert.deepEqual(nameChanges(other, one).added, [name]);
    });
  });

  it("a brand's capitals corrected are a respelling, not a new name", () => {
    assert.deepEqual(nameChanges("IPhone users voted.", "iPhone users voted."), NONE);
    assert.deepEqual(nameChanges("OpenAI workers voted.", "openAI workers voted."), NONE);
  });
});

describe("compare: forms no one is named by", () => {
  ["You're aiming for a finer grind.", "You’re aiming for a finer grind.", "**Pros:** No monthly fees.", "**Pros**\n\nNo monthly fees."].forEach((source) => {
    it(source, () => {
      assert.deepEqual(namesOf(source), []);
    });
  });

  it("the other readers of names still see them", () => {
    const source = "You're aiming for a finer grind.";
    assert.deepEqual(
      nameSpans(documentOf(source)).map((run) => source.slice(run.start, run.end)),
      ["You're"],
    );
  });
});
