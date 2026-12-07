import type { Rubric } from "./rubric.ts";
import { renamedAmong, withCurrentKeys, type RenamedUse, type RuleRenames } from "../rule-renames.ts";
import { rubricRuleEntries } from "./task-rubric.ts";

// Pure: a grade rubric with every old rule id under its rules (the top level's and each task's) moved to the id the rule has now.

/** Where the rubric was written: the file, and the path its rules sit under there (`grade.` in chaff.yaml, none in a --rubric file). */
export type RubricPlace = { readonly file: string; readonly base: string };

const renamedIn = (rubric: Rubric | undefined, renames: RuleRenames, place: RubricPlace): RenamedUse[] =>
  rubricRuleEntries(rubric).flatMap((entry) => renamedAmong([entry.id], `${place.file} (${place.base}${entry.path})`, renames));

const tasksMoved = (tasks: Rubric["tasks"], renames: RuleRenames): Pick<Rubric, "tasks"> =>
  tasks === undefined
    ? {}
    : { tasks: Object.fromEntries(Object.entries(tasks).map(([name, task]) => [name, { ...task, rules: withCurrentKeys(task.rules, renames) }])) };

/** The rubric as if every old id were written as the new one, and where each was, for the warnings. One with none comes back as it is. */
export const rubricWithCurrentIds = (
  rubric: Rubric | undefined,
  renames: RuleRenames,
  place: RubricPlace,
): { readonly rubric: Rubric | undefined; readonly renamed: readonly RenamedUse[] } => {
  const renamed = renamedIn(rubric, renames, place);
  if (rubric === undefined || renamed.length === 0) return { rubric, renamed };
  return { rubric: { ...rubric, rules: withCurrentKeys(rubric.rules, renames), ...tasksMoved(rubric.tasks, renames) }, renamed };
};
