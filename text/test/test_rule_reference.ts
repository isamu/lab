import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { rulesByGroup } from "../packages/chaff/src/rule-guide.ts";
import type { RuleDefinition } from "../packages/chaff/src/plugin.ts";
import { pieceNumbers } from "../scripts/pieces.ts";
import { runnableRules } from "../scripts/rule-example-checks.ts";
import { RULE_EXAMPLE_PIECES, rulesOfPiece } from "./rule-example-pieces.ts";

// The guide's reference (site/src/content/guide/*/reference.md) is built from these fields of every rule file.
// A rule without them would drop off the page, or show a reader an example chaff says nothing about.

const rules = loadRules("en");
const READER_LANGUAGES = ["ja", "en"];
/** The rule list shows the summary as one line under the rule's name, for a reader who is not an engineer. */
const SUMMARY_MAX_CHARS: Readonly<Record<string, number>> = { ja: 60, en: 80 };

const languagesOf = (rule: RuleDefinition): readonly string[] => rule.languages ?? READER_LANGUAGES;

/** A level's number needs words only when it is a number that changes; L4 and rules with nothing to count set severities. */
const needsLevelMeaning = (rule: RuleDefinition): boolean =>
  rule.layer !== "L4" && rule.level_sets !== "severity" && new Set(Object.values(rule.levels)).size > 1;

const lackingOf = (rule: RuleDefinition): string[] => [
  ...(rule.guide?.group === undefined ? ["group"] : []),
  ...READER_LANGUAGES.filter((language) => (rule.guide?.summary[language] ?? "") === "").map((language) => `summary.${language}`),
  ...languagesOf(rule)
    .filter((language) => rule.guide?.examples[language] === undefined)
    .map((language) => `example.${language} (before and after)`),
  ...READER_LANGUAGES.filter((language) => (rule.guide?.notFlagged[language] ?? "") === "").map((language) => `not_flagged.${language}`),
  ...(needsLevelMeaning(rule) ? READER_LANGUAGES : [])
    .filter((language) => !(rule.guide?.levelMeaning[language] ?? "").includes("{limit}"))
    .map((language) => `level_meaning.${language} (with {limit})`),
];

describe("rule reference — the plain-language fields of every rule file", () => {
  it("every rule has a group, a summary and what it does not flag in both languages, an example in each language it checks, and words for its levels", () => {
    const lacking = rules.flatMap((rule) => {
      const fields = lackingOf(rule);
      return fields.length === 0 ? [] : [`${rule.id}.yaml lacks ${fields.join(", ")}`];
    });
    assert.deepEqual(lacking, []);
  });

  it("every summary fits on one line of the rule list", () => {
    const tooLong = rules.flatMap((rule) =>
      READER_LANGUAGES.flatMap((language) => {
        const length = [...(rule.guide?.summary[language] ?? "")].length;
        const limit = SUMMARY_MAX_CHARS[language] ?? 0;
        return length > limit ? [`${rule.id}: summary.${language} runs ${String(length)} (limit ${String(limit)})`] : [];
      }),
    );
    assert.deepEqual(tooLong, []);
  });

  it("no rule has an example in a language it does not check", () => {
    const stray = rules.flatMap((rule) =>
      Object.keys(rule.guide?.examples ?? {})
        .filter((language) => !languagesOf(rule).includes(language))
        .map((language) => `${rule.id}: example.${language}`),
    );
    assert.deepEqual(stray, []);
  });

  it("the reference lists every rule, once", () => {
    const listed = rulesByGroup(rules, (rule) => rule.guide?.group).flatMap(({ rules: members }) => members.map((rule) => rule.id));
    const byName = (left: string, right: string): number => left.localeCompare(right, "en");
    assert.deepEqual(listed.toSorted(byName), rules.map((rule) => rule.id).toSorted(byName));
  });
});

describe("rule reference — the examples' pieces", () => {
  it("the pieces together hold every rule whose examples are run, each once", () => {
    const pieces = Array.from({ length: RULE_EXAMPLE_PIECES }, (_, index) => rulesOfPiece(rules, index + 1).map((rule) => rule.id));
    const byName = (left: string, right: string): number => left.localeCompare(right, "en");
    assert.deepEqual(
      pieces.flat().toSorted(byName),
      runnableRules(rules)
        .map((rule) => rule.id)
        .toSorted(byName),
    );
  });

  it("there is one test file per piece (test_rule_reference_examples_<n>.ts)", () => {
    const pieces = Array.from({ length: RULE_EXAMPLE_PIECES }, (_, index) => index + 1);
    assert.deepEqual(pieceNumbers(readdirSync(import.meta.dirname), "test_rule_reference_examples"), pieces);
  });
});
