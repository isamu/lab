// Pure: which rule an id names when a renamed rule's old id may also be a loaded rule's own id (a team's custom rule).
// A rule that has the id today keeps it: an old id is read as its new one only while no loaded rule has it.

import type { RuleDefinition } from "./plugin.ts";

type Named = Pick<RuleDefinition, "id" | "renamed_from">;

/** What an id names: nothing, a loaded rule, a renamed rule by its old id, or no rule chaff knows. */
export type RuleIdResolution =
  | { readonly kind: "none" }
  | { readonly kind: "rule"; readonly id: string }
  | { readonly kind: "renamed"; readonly from: string; readonly to: string }
  | { readonly kind: "unknown"; readonly id: string };

/** A loaded rule whose id is a renamed rule's old id: the rule keeps it, and renamedTo is where the old id would have led. */
export type OldIdTaken = { readonly id: string; readonly renamedTo: string };

/** Every old id with the id its rule has now, whether or not a loaded rule has taken it. */
const oldIdPairs = (rules: readonly Named[]): [string, string][] =>
  rules.flatMap((rule) => (rule.renamed_from ?? []).map((old): [string, string] => [old, rule.id]));

/** The old ids still read as their new ones: those no loaded rule has as its own id. */
export const renamedIdPairs = (rules: readonly Named[]): [string, string][] => {
  const live = new Set(rules.map((rule) => rule.id));
  return oldIdPairs(rules).filter(([old]) => !live.has(old));
};

export const resolveRuleId = (id: string | undefined, rules: readonly Named[]): RuleIdResolution => {
  if (id === undefined || id === "") return { kind: "none" };
  if (rules.some((rule) => rule.id === id)) return { kind: "rule", id };
  const pair = renamedIdPairs(rules).find(([old]) => old === id);
  return pair === undefined ? { kind: "unknown", id } : { kind: "renamed", from: id, to: pair[1] };
};

/** The claimants (a team's rules) whose id is an old id of one of the rules, each with the rule the old id was renamed to. */
export const oldIdsTaken = (claimants: readonly Pick<Named, "id">[], rules: readonly Named[]): OldIdTaken[] => {
  const pairs = oldIdPairs(rules);
  return claimants.flatMap((claimant) =>
    pairs.filter(([old, to]) => old === claimant.id && to !== claimant.id).map(([, to]) => ({ id: claimant.id, renamedTo: to })),
  );
};
