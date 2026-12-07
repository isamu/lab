// The rule reference's examples, run in pieces. Running every example is one of the slowest things the suite does, so each
// test/test_rule_reference_examples_<n>.ts runs one piece, and CI's test parts put the pieces on different runners.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import type { RuleDefinition } from "../packages/chaff/src/plugin.ts";
import { weightedPieces } from "../scripts/pieces.ts";
import { runAllExamples } from "../scripts/rule-examples.ts";

/** How many test/test_rule_reference_examples_<n>.ts files there are; test_rule_reference.ts checks they cover every rule. */
export const RULE_EXAMPLE_PIECES = 4;

/** The rules whose examples are run: chaff test's rules (L4) are read by an AI, not run here. */
export const runnableRules = (rules: readonly RuleDefinition[]): RuleDefinition[] => rules.filter((rule) => rule.layer !== "L4");

const exampleCount = (rule: RuleDefinition): number => Object.keys(rule.guide?.examples ?? {}).length;

/** Piece `piece` (from 1) of the runnable rules, balanced by how many examples each rule has. */
export const rulesOfPiece = (rules: readonly RuleDefinition[], piece: number): RuleDefinition[] =>
  weightedPieces(runnableRules(rules), exampleCount, RULE_EXAMPLE_PIECES)[piece - 1] ?? [];

/** The test of one piece: each example's before is reported by its rule, and its after is not. */
export const describeExamplePiece = (piece: number): void => {
  describe(`rule reference — chaff says what the page says it says (piece ${piece} of ${RULE_EXAMPLE_PIECES})`, () => {
    it("each example's before is reported by its rule, and its after is not (chaff test's rules are read by an AI, not run here)", async () => {
      const outcomes = await runAllExamples(rulesOfPiece(loadRules("en"), piece));
      const wrong = outcomes.flatMap((outcome) => [
        ...(outcome.before.length === 0 ? [`${outcome.rule} ${outcome.language}: before is not reported`] : []),
        ...outcome.after.map((finding) => `${outcome.rule} ${outcome.language}: after is still reported: ${finding.message}`),
      ]);
      assert.deepEqual(wrong, []);
    });
  });
};
