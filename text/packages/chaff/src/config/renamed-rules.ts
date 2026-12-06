// Pure: chaff.yaml with every old rule id moved to the id the rule has now, and where each old id was written.
// rules:, options:, each by_path entry's rules: and options:, and allow:'s rules lists all read rule ids.

import type { Config } from "./load.ts";
import type { PathRule } from "./by-path.ts";
import { currentRuleId, renamedAmong, withCurrentKeys, type RenamedUse, type RuleRenames } from "../rule-renames.ts";

type RuleBlocks = Pick<PathRule, "rules" | "limits" | "unreadableRules" | "options">;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The ids one block of settings names: its levels, numbers, unreadable values and options. */
const idsOf = (blocks: RuleBlocks): string[] => [
  ...new Set([
    ...Object.keys(blocks.rules ?? {}),
    ...Object.keys(blocks.limits ?? {}),
    ...(blocks.unreadableRules ?? []).map((entry) => entry.id),
    ...Object.keys(blocks.options ?? {}),
  ]),
];

/** A block of settings with each old id moved; a block that does not write a part keeps it unwritten. */
const movedBlocks = <T extends RuleBlocks>(blocks: T, renames: RuleRenames): T => ({
  ...blocks,
  ...(blocks.rules === undefined ? {} : { rules: withCurrentKeys(blocks.rules, renames) }),
  ...(blocks.limits === undefined ? {} : { limits: withCurrentKeys(blocks.limits, renames) }),
  ...(blocks.unreadableRules === undefined
    ? {}
    : { unreadableRules: blocks.unreadableRules.map((entry) => ({ ...entry, id: currentRuleId(entry.id, renames) })) }),
  ...(blocks.options === undefined ? {} : { options: withCurrentKeys(blocks.options, renames) }),
});

/** An allow entry's rules as written: one id or a list. Anything else is left for allow.ts to report. */
const entryRules = (entry: unknown): string[] | undefined => {
  if (!isRecord(entry)) return undefined;
  const rules = entry["rules"];
  if (typeof rules === "string") return [rules.trim()];
  return Array.isArray(rules) ? rules.map((id: unknown) => String(id).trim()) : undefined;
};

/** allow: is kept as written until allow.ts reads it; only an entry's rule ids are touched. */
const allowRulesOf = (allow: unknown): string[] => (Array.isArray(allow) ? allow.flatMap((entry: unknown) => entryRules(entry) ?? []) : []);

const movedAllow = (allow: unknown, renames: RuleRenames): unknown =>
  Array.isArray(allow)
    ? allow.map((entry: unknown) => {
        const rules = entryRules(entry);
        return rules === undefined || !isRecord(entry) ? entry : { ...entry, rules: rules.map((id) => currentRuleId(id, renames)) };
      })
    : allow;

/** Where an old id was written: rules, options, by_path (by the entry's files), allow. */
const renamedIn = (config: Config, renames: RuleRenames): RenamedUse[] => [
  ...renamedAmong(idsOf(config), `${config.path ?? "chaff.yaml"} (rules)`, renames),
  ...config.byPath.flatMap((entry) => renamedAmong(idsOf(entry), `${config.path ?? "chaff.yaml"} (by_path ${entry.files.join(", ")})`, renames)),
  ...renamedAmong(allowRulesOf(config.allow), `${config.path ?? "chaff.yaml"} (allow)`, renames),
];

/**
 * chaff.yaml as if every old rule id were written as the new one. renamedRules keeps where each old id was, for the
 * warnings; settings with no old id come back as they are, so reading them twice changes nothing.
 */
export const withCurrentRuleIds = (config: Config, renames: RuleRenames): Config => {
  const renamed = renamedIn(config, renames);
  if (renamed.length === 0) return config;
  const moved = movedBlocks({ ...config, options: config.options ?? {} }, renames);
  return {
    ...moved,
    byPath: config.byPath.map((entry) => movedBlocks(entry, renames)),
    allow: movedAllow(config.allow, renames),
    renamedRules: [...(config.renamedRules ?? []), ...renamed],
  };
};
