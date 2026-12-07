import { join } from "node:path";
import { CONFIG_FILE, type Config } from "../config/load.ts";
import { applyLevel } from "../config/write.ts";
import { withCurrentRuleIds } from "../config/renamed-rules.ts";
import { rulesOf } from "../custom/load.ts";
import { CLI_TEXT } from "../cli-text.ts";
import type { Level, RuleDefinition } from "../plugin.ts";
import { lookUpRule, type RuleLookup } from "../rule-lookup.ts";
import { renamedRuleWarning } from "../rule-renamed-text.ts";
import { ruleRenamesOf } from "../rule-renames.ts";
import { hostLanguage, type UiLanguage } from "../ui.ts";

// The commands that name one rule by id (explain, relax, strict, off, enable), and chaff.yaml read with old ids renamed.

/**
 * chaff.yaml with old rule ids read as the new ones; the warnings come with the other settings' (settingWarnings).
 * Read from the en rules: renamed_from is the same in every language, and an unknown language must reach settingProblems.
 */
export const withRenamedRuleIds = (config: Config): Config => withCurrentRuleIds(config, ruleRenamesOf(rulesOf("en", config)));

const LEVEL_COMMAND: Readonly<Record<Level, string>> = { relaxed: "relax", strict: "strict", off: "off", normal: "enable" };

/** The rule an id names where `where` read it, with a warning on stderr when it is an old id. */
const lookUpWarned = (rules: readonly RuleDefinition[], id: string | undefined, where: string, ui: UiLanguage): RuleLookup => {
  const found = lookUpRule(rules, id, where);
  if (found.renamed !== undefined) console.error(`chaff: ${renamedRuleWarning(found.renamed, ui)}`);
  return found;
};

/** The rule an id on the command line names; an old id names its rule's new id, with a warning on stderr. */
export const findRule = (rules: readonly RuleDefinition[], id: string | undefined, command: string, ui: UiLanguage): RuleDefinition | undefined =>
  lookUpWarned(rules, id, `chaff ${command}`, ui).rule;

/** A --rule flag's id as the rule has it now (eval, feedback): an old id gives the new one, with a warning on stderr. */
export const currentFlagRule = (rules: readonly RuleDefinition[], id: string | undefined, command: string, ui: UiLanguage): string | undefined =>
  lookUpWarned(rules, id, `chaff ${command} --rule`, ui).renamed?.to ?? id;

/** relax, strict, off and enable: the rule's level written to chaff.yaml, under the rule's id today. */
export const changeSetting = (config: Config, command: Level, ruleId: string | undefined, why: string | undefined): number => {
  const ui = hostLanguage(config.language, process.env);
  const language = config.language ?? hostLanguage(undefined, process.env);
  const rule = findRule(rulesOf(language, config), ruleId, LEVEL_COMMAND[command], ui);
  if (rule === undefined) {
    console.error(CLI_TEXT[ui].unknownRule(ruleId ?? CLI_TEXT[ui].unnamed));
    return 1;
  }
  const outcome = applyLevel(join(process.cwd(), CONFIG_FILE), rule, command, why, language, process.env["USER"] ?? "unknown");
  console.log(outcome.message);
  return outcome.ok ? 0 : 1;
};
