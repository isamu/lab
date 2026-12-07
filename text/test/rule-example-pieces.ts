// The rule reference's examples, run in pieces. Running every example is one of the slowest things the suite does, so each
// test/test_rule_reference_examples_<n>.ts runs one piece, and CI's test parts put the pieces on different runners.
// On an ubuntu pull-request run these files are left out (scripts/test-skips.json): chaff-site.yml's example jobs make the
// same check (scripts/rule-examples.ts --assert) on the outcomes the site is built from.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import type { RuleDefinition } from "../packages/chaff/src/plugin.ts";
import { weightedPieces } from "../scripts/pieces.ts";
import { runnableRules, wrongOutcomes } from "../scripts/rule-example-checks.ts";
import { runAllExamples } from "../scripts/rule-examples.ts";

/** How many test/test_rule_reference_examples_<n>.ts files there are; test_rule_reference.ts checks they cover every rule. */
export const RULE_EXAMPLE_PIECES = 4;

const exampleCount = (rule: RuleDefinition): number => Object.keys(rule.guide?.examples ?? {}).length;

/** Piece `piece` (from 1) of the runnable rules, balanced by how many examples each rule has. */
export const rulesOfPiece = (rules: readonly RuleDefinition[], piece: number): RuleDefinition[] =>
  weightedPieces(runnableRules(rules), exampleCount, RULE_EXAMPLE_PIECES)[piece - 1] ?? [];

/** The test of one piece: each example's before is reported by its rule, and its after is not. */
export const describeExamplePiece = (piece: number): void => {
  describe(`rule reference — chaff says what the page says it says (piece ${piece} of ${RULE_EXAMPLE_PIECES})`, () => {
    it("each example's before is reported by its rule, and its after is not (chaff test's rules are read by an AI, not run here)", async () => {
      const rules = loadRules("en");
      assert.deepEqual(wrongOutcomes(await runAllExamples(rulesOfPiece(rules, piece)), rules), []);
    });
  });
};
