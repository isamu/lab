// Pure: the rule an id names on the command line (explain, relax, strict, off, enable), an old id included.

import type { RuleDefinition } from "./plugin.ts";
import { currentRuleId, ruleRenamesOf, type RenamedUse } from "./rule-renames.ts";

export type RuleLookup = { readonly rule: RuleDefinition | undefined; readonly renamed?: RenamedUse };

/** The rule with this id, or the rule it was renamed to, with the rename to warn about. where: the command that read the id. */
export const lookUpRule = (rules: readonly RuleDefinition[], id: string | undefined, where: string): RuleLookup => {
  if (id === undefined) return { rule: undefined };
  const current = currentRuleId(id, ruleRenamesOf(rules));
  const rule = rules.find((entry) => entry.id === current);
  return current === id || rule === undefined ? { rule } : { rule, renamed: { where, from: id, to: current } };
};
