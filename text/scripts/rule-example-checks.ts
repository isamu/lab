// What the rule reference's examples must show: each example's before is reported by its rule, and its after is not.
// The test files (test/test_rule_reference_examples_<n>.ts) and the site's example jobs (rule-examples.ts --assert) both ask this.
import type { RuleDefinition } from "../packages/chaff/src/plugin.ts";
import type { ExampleOutcome } from "../packages/chaff/src/rule-guide.ts";

/** The rules whose examples are checked: chaff test's rules (L4) are read by an AI, not run here. */
export const runnableRules = (rules: readonly RuleDefinition[]): RuleDefinition[] => rules.filter((rule) => rule.layer !== "L4");

/** Each outcome of a runnable rule whose before is not reported or whose after still is, one line per problem. */
export const wrongOutcomes = (outcomes: readonly ExampleOutcome[], rules: readonly RuleDefinition[]): string[] => {
  const runnable = new Set(runnableRules(rules).map((rule) => rule.id));
  return outcomes
    .filter((outcome) => runnable.has(outcome.rule))
    .flatMap((outcome) => [
      ...(outcome.before.length === 0 ? [`${outcome.rule} ${outcome.language}: before is not reported`] : []),
      ...outcome.after.map((finding) => `${outcome.rule} ${outcome.language}: after is still reported: ${finding.message}`),
    ]);
};
