// Pure: the rule an id names on the command line (explain, relax, strict, off, enable), an old id included.

import type { RuleDefinition } from "./plugin.ts";
import type { RenamedUse } from "./rule-renames.ts";
import { resolveRuleId } from "./rule-id-resolution.ts";

export type RuleLookup = { readonly rule: RuleDefinition | undefined; readonly renamed?: RenamedUse };

/** The rule with this id, or the rule it was renamed to, with the rename to warn about. where: the command that read the id. */
export const lookUpRule = (rules: readonly RuleDefinition[], id: string | undefined, where: string): RuleLookup => {
  const resolved = resolveRuleId(id, rules);
  if (resolved.kind === "none" || resolved.kind === "unknown") return { rule: undefined };
  if (resolved.kind === "rule") return { rule: rules.find((entry) => entry.id === resolved.id) };
  const rule = rules.find((entry) => entry.id === resolved.to);
  return rule === undefined ? { rule } : { rule, renamed: { where, from: resolved.from, to: resolved.to } };
};
