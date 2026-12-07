import type { Texts, UiLanguage } from "./ui.ts";
import type { RenamedUse } from "./rule-renames.ts";
import type { OldIdTaken } from "./rule-id-resolution.ts";
import type { StetProblem } from "./stet.ts";

/** Said wherever an old rule id is read: the rule has a new name, the old one still works, and which to write. */
const TEXT: Texts<(where: string, from: string, to: string) => string> = {
  ja: (where, from, to) => `${where}: ${from} は ${to} に名前が変わりました。${to} と書いてください（${from} も 2.0.0 までは効きます）`,
  en: (where, from, to) => `${where}: ${from} is now named ${to}; write ${to} (${from} still works until 2.0.0)`,
};

export const renamedRuleWarning = (use: RenamedUse, ui: UiLanguage): string => TEXT[ui](use.where, use.from, use.to);

/** A warning for each stet that names a rule by an old id: it still silences the rule, under the new id. */
export const renamedInStets = (path: string, problems: readonly StetProblem[], ui: UiLanguage): string[] =>
  problems.flatMap((problem) =>
    problem.kind === "renamed-rule" && problem.rule !== undefined && problem.to !== undefined
      ? [renamedRuleWarning({ where: `${path}:${problem.line} (stet)`, from: problem.rule, to: problem.to }, ui)]
      : [],
  );

/** Said when a team's rule has a renamed rule's old id: the id names the team's rule, and the renamed rule goes by its new id. */
const TAKEN: Texts<(where: string, id: string, to: string) => string> = {
  ja: (where, id, to) =>
    `${where}: ${id} はチームのルールとして読みます。以前 ${id} と呼んでいた chaff のルールは ${to} です。そちらを指すときは ${to} と書いてください`,
  en: (where, id, to) => `${where}: ${id} is your team's rule here; the rule chaff used to call ${id} is now ${to}, so write ${to} to name that one`,
};

export const oldIdTakenWarning = (where: string, taken: OldIdTaken, ui: UiLanguage): string => TAKEN[ui](where, taken.id, taken.renamedTo);
