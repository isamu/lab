// Pure: chaff.yaml with every old rule id moved to the id the rule has now, and where each old id was written.
// rules:, options:, each by_path entry's rules: and options:, allow:'s rules lists, and the style it names all read rule ids.

import type { AppliedStyle, Config } from "./load.ts";
import { styleSource } from "./style.ts";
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

/** The entries of a map keyed by rule id whose id `keep` says to keep. */
const entriesWhere = <T>(record: Readonly<Record<string, T>>, keep: (id: string) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([id]) => keep(id)));

/** The levels chaff.yaml itself wrote: config.rules once its style is applied holds the style's too (style.ts). */
const ownRules = (config: Config): Config["rules"] => entriesWhere(config.rules, (id) => config.applied?.levelsFrom.includes(id) !== true);

/** The ids the style named: the levels it decided, its options and its numbers. */
const styleIdsOf = (applied: AppliedStyle): string[] => [...new Set([...applied.levelsFrom, ...Object.keys(applied.options), ...Object.keys(applied.limits)])];

/**
 * The style's part moved, and its levels laid again under chaff.yaml's, as withStyle lays them: a level the style decided
 * stays the style's only where chaff.yaml, now read with the new ids, sets neither a level nor a number for the rule.
 */
const movedStyle = (config: Config, own: Pick<Config, "rules" | "limits">, renames: RuleRenames): Pick<Config, "rules" | "applied"> => {
  const { applied } = config;
  if (applied === undefined) return { rules: own.rules };
  const styleLevels = withCurrentKeys(
    entriesWhere(config.rules, (id) => applied.levelsFrom.includes(id)),
    renames,
  );
  const levelsFrom = Object.keys(styleLevels).filter((id) => own.rules[id] === undefined && own.limits[id] === undefined);
  const decided = (id: string): boolean => levelsFrom.includes(id);
  return {
    rules: { ...entriesWhere(styleLevels, decided), ...own.rules },
    applied: {
      ...applied,
      levelsFrom,
      options: withCurrentKeys(applied.options, renames),
      limits: entriesWhere(withCurrentKeys(applied.limits, renames), decided),
    },
  };
};

/** Where an old id was written: rules, options, by_path (by the entry's files), allow, and the style chaff.yaml names. */
const renamedIn = (config: Config, renames: RuleRenames): RenamedUse[] => [
  ...renamedAmong(idsOf({ ...config, rules: ownRules(config) }), `${config.path ?? "chaff.yaml"} (rules)`, renames),
  ...config.byPath.flatMap((entry) => renamedAmong(idsOf(entry), `${config.path ?? "chaff.yaml"} (by_path ${entry.files.join(", ")})`, renames)),
  ...renamedAmong(allowRulesOf(config.allow), `${config.path ?? "chaff.yaml"} (allow)`, renames),
  ...(config.applied === undefined ? [] : renamedAmong(styleIdsOf(config.applied), styleSource(config.applied.style), renames)),
];

/**
 * chaff.yaml as if every old rule id were written as the new one. renamedRules keeps where each old id was, for the
 * warnings; settings with no old id come back as they are, so reading them twice changes nothing.
 */
export const withCurrentRuleIds = (config: Config, renames: RuleRenames): Config => {
  const renamed = renamedIn(config, renames);
  if (renamed.length === 0) return config;
  const moved = movedBlocks({ ...config, rules: ownRules(config), options: config.options ?? {} }, renames);
  return {
    ...moved,
    ...movedStyle(config, moved, renames),
    byPath: config.byPath.map((entry) => movedBlocks(entry, renames)),
    allow: movedAllow(config.allow, renames),
    renamedRules: [...(config.renamedRules ?? []), ...renamed],
  };
};
