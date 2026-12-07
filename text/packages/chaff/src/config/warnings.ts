import type { Config } from "./load.ts";
import type { RuleDefinition } from "../plugin.ts";
import type { UiLanguage } from "../ui.ts";
import { ruleProblems } from "./rule-problems.ts";
import { nameProblems } from "./name-problems.ts";
import { termProblems } from "./term-problems.ts";
import { consistentProblems } from "./consistent-problems.ts";
import { byPathProblems, byPathRuleProblems } from "./by-path-problems.ts";
import { allowRuleWarnings } from "./allow-problems.ts";
import { configOptionProblems } from "./option-problems.ts";
import { configGuideProblems } from "../genre-guide/of-config.ts";
import { oldIdTakenWarning, renamedRuleWarning } from "../rule-renamed-text.ts";
import { oldIdsTaken } from "../rule-id-resolution.ts";
import { customRulesOf } from "../custom/load.ts";

/** The team's rules that have a renamed rule's old id: they keep it, so the old id no longer leads to the renamed rule. */
const takenOldIdWarnings = (config: Config, rules: readonly RuleDefinition[], ui: UiLanguage): string[] =>
  oldIdsTaken(customRulesOf(config).rules, rules).map((taken) => oldIdTakenWarning(`${config.path ?? "chaff.yaml"} (custom_rules)`, taken, ui));

/** Old rule ids, which still work under their new names; then everything in chaff.yaml that has no effect: unknown rules or levels, unreadable names, terms, consistent groups or by_path entries, rules under allow that chaff does not have, options that do not apply, guides that cannot be read. Said before the results. */
export const settingWarnings = (config: Config, rules: readonly RuleDefinition[], ui: UiLanguage): string[] => [
  ...(config.renamedRules ?? []).map((use) => renamedRuleWarning(use, ui)),
  ...takenOldIdWarnings(config, rules, ui),
  ...ruleProblems(config, rules, ui),
  ...nameProblems(config, ui),
  ...termProblems(config, ui),
  ...consistentProblems(config, ui),
  ...byPathProblems(config, ui),
  ...byPathRuleProblems(config, rules, ui),
  ...allowRuleWarnings(config, rules, ui),
  ...configOptionProblems(config, rules, ui),
  ...configGuideProblems(config, ui),
];
