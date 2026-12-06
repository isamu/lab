// Pure: a renamed rule's old ids, read from the rules' renamed_from, and how an id written anywhere maps to today's.
// A stable rule id is promised until 2.0 (docs/stability.md), so an old id keeps working, with a warning naming the new one.

import type { RuleDefinition } from "./plugin.ts";

/** Old id → the id the rule has now. */
export type RuleRenames = ReadonlyMap<string, string>;

/** An old id found where an id is read: where (rules, a stet, a command), the id as written, and the id it now names. */
export type RenamedUse = { readonly where: string; readonly from: string; readonly to: string };

export const NO_RENAMES: RuleRenames = new Map();

/** Each rule's renamed_from. An old id that is some rule's id today stays that rule's: a rename never takes a live id. */
export const ruleRenamesOf = (rules: readonly Pick<RuleDefinition, "id" | "renamed_from">[]): RuleRenames => {
  const live = new Set(rules.map((rule) => rule.id));
  return new Map(rules.flatMap((rule) => (rule.renamed_from ?? []).filter((old) => !live.has(old)).map((old): [string, string] => [old, rule.id])));
};

/** The id a rule has now, for an id as written: an old id gives the new one, anything else comes back as it is. */
export const currentRuleId = (id: string, renames: RuleRenames): string => renames.get(id) ?? id;

/** The old ids among ids as written, each with the id it now names. */
export const renamedAmong = (ids: readonly string[], where: string, renames: RuleRenames): RenamedUse[] =>
  ids.flatMap((id) => {
    const to = renames.get(id);
    return to === undefined ? [] : [{ where, from: id, to }];
  });

/** A map keyed by rule id, with each old id moved to the new one. Where both are written, the value under the new id wins. */
export const withCurrentKeys = <T>(record: Readonly<Record<string, T>>, renames: RuleRenames): Record<string, T> => {
  const moved = Object.entries(record).filter(([id]) => renames.has(id));
  if (moved.length === 0) return { ...record };
  const kept = Object.entries(record).filter(([id]) => !renames.has(id));
  return Object.fromEntries([...moved.map(([id, value]): [string, T] => [currentRuleId(id, renames), value]), ...kept]);
};
