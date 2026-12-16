// A rule file's keep_on: the groups, or groups in one language ("technical (en)"), the measurement would turn the rule
// off for, where a person keeps it on, each with why. `yarn rules:measure --apply` writes no off for them. Pure.
import { offTargetOf } from "../packages/chaff/src/rule-offs.ts";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The off_for keys a rule's keep_on names, checked against the groups and languages chaff knows; empty when it has none. */
export const keepOnOf = (rule: string, raw: unknown, groups: readonly string[], languages: readonly string[] = ["ja", "en"]): string[] => {
  if (raw === undefined || raw === null) return [];
  if (!isRecord(raw)) throw new Error(`${rule}: keep_on must map a group, or a group in one language, to why the rule stays on`);
  return Object.entries(raw).map(([key, reason]) => {
    const target = offTargetOf(key);
    if (!groups.includes(target.id)) throw new Error(`${rule}: keep_on names ${key}, which is no group`);
    if (target.language !== undefined && !languages.includes(target.language))
      throw new Error(`${rule}: keep_on names ${key}, in a language chaff does not read`);
    if (typeof reason !== "string" || reason.trim() === "") throw new Error(`${rule}: keep_on.${key} needs a reason`);
    return key;
  });
};

/** Whether keep_on keeps the rule on for this off_for key: it names the key, or the key's group in every language. */
export const isKeptOn = (key: string, keepOn: readonly string[]): boolean => keepOn.includes(key) || keepOn.includes(offTargetOf(key).id);
