// Which rules run by default, decided from `yarn rules:measure` (spec §21.1). Pure: the measurement and the rules are
// passed in, so the test can hold every rule to what the committed corpus/rules-measure.json says.
import type { RuleDefinition } from "../packages/chaff/src/plugin.ts";
import type { GenreData } from "../packages/chaff/src/genre-parse.ts";
import { presetLevelsOf } from "../packages/chaff/src/genre-parse.ts";
import { severityAt } from "../packages/chaff/src/levels.ts";
import { offKeyOf, offTargetOf } from "../packages/chaff/src/rule-offs.ts";
import { isKeptOn } from "./keep-on.ts";
import { benchPrecision, shareOf, type LanguageShares, type RuleMeasure } from "./rules-measure-score.ts";
import { precisionOf, type GroupPrecision, type LanguagePrecision } from "./rules-precision-score.ts";

/** A rule that reports on at most this share of a group's human documents runs at its own level there. */
export const NORMAL_MAX_SHARE = 0.1;
/** A rule that reports on more than this share of a group's human documents is off for that group: it describes the genre, not a mistake. */
export const OFF_MIN_SHARE = 0.5;
/** Fewer documents than this in a group, and one document moves the share past either line: the group does not decide. */
export const MIN_DOCUMENTS = 10;
/**
 * A language decides an off on its own only with this many documents in the group: twice the whole-group minimum. A
 * language-only off overrules the group's combined share, so it needs more than the least a group needs, and at this many
 * documents one more firing moves the share half as far as at the group minimum.
 */
export const LANGUAGE_MIN_DOCUMENTS = 2 * MIN_DOCUMENTS;
/**
 * A language turns a group off on its own only when the rule reports on at least this share of its documents there. It
 * sets aside the share of the whole group, so a bare majority, which one document either way can flip, is not enough.
 */
export const LANGUAGE_OFF_MIN_SHARE = 0.55;
/** Every finding a rule gives in the bench and the AI-shape bench must be right for it to run at its own level. */
export const BENCH_MIN_PRECISION = 1;
/** A rule whose judged findings in a group are right this often or less is off for that group (yarn rules:precision). */
export const LOW_PRECISION_MAX = 0.2;
/** Fewer judged findings than this, and one verdict moves the precision too far: the group does not decide. */
export const PRECISION_MIN_FINDINGS = 15;
/** Findings from fewer documents than this are one document's pattern, not the group's: the group does not decide. */
export const PRECISION_MIN_DOCUMENTS = 3;

/** Enough judged findings, from enough documents, show the rule is rarely right in this language. */
export const isRarelyRight = (counts: LanguagePrecision): boolean =>
  counts.correct + counts.falsePositive >= PRECISION_MIN_FINDINGS &&
  counts.documents >= PRECISION_MIN_DOCUMENTS &&
  (precisionOf(counts) ?? 1) <= LOW_PRECISION_MAX;

/**
 * The groups where the rule is rarely right in every language it reports in there. The off holds in both languages, so
 * a language it reports in without that evidence (too few verdicts, or only unjudged findings) keeps the group on; a
 * language it gives no finding in has nothing to lose.
 */
export const lowPrecisionGroups = (groups: Readonly<Record<string, GroupPrecision>> | undefined): string[] =>
  Object.entries(groups ?? {})
    .filter(([, languages]) => Object.keys(languages).length > 0 && Object.values(languages).every(isRarelyRight))
    .map(([group]) => group);

/**
 * The groups with a genre that genres.yaml turns this rule on for by hand, with its reason written there. Judged
 * precision does not overrule a written reason: the group stays on, and `yarn rules:precision` lists it for a person.
 */
export const heldOnGroups = (data: GenreData, rule: string): Set<string> =>
  new Set(data.genres.filter((genre) => genre.rules[rule] !== undefined && genre.rules[rule] !== "off").map((genre) => genre.id.split("/")[0] ?? genre.id));

/**
 * How a rule runs with no settings:
 *   judge:        a meaning check (L4) that `chaff test` runs; not measured here
 *   experimental: no group has enough documents it ran on; runs only with --experimental
 *   normal:       on, at its own level
 *   info:         on, but its findings are information (reports on too many human documents, or a bench finding was wrong)
 *   kept:         not placed: too few documents had what it needs to run (why: chaff's reason), so its status stays as written
 * `off` lists the groups it reports on most human documents of, and those its judged findings are rarely right in;
 * it is off for every genre in them. An entry written "<group> (<language>)" is off in that language only.
 */
export type Standing =
  | { readonly kind: "judge" }
  | { readonly kind: "experimental" }
  | { readonly kind: "kept"; readonly why: string }
  | { readonly kind: "normal" | "info"; readonly off: readonly string[] };

type RuleFacts = Pick<RuleDefinition, "id" | "layer" | "status">;

const benchPasses = (measure: RuleMeasure): boolean => {
  const precision = benchPrecision(measure);
  const missed = measure.bench === undefined ? 0 : measure.bench.planted - measure.bench.found;
  return missed === 0 && (precision === undefined || precision >= BENCH_MIN_PRECISION);
};

/** The groups with enough documents to decide, with the share of them the rule reports on. */
const decidingShares = (measure: RuleMeasure): (readonly [string, number])[] =>
  Object.entries(measure.groups)
    .filter(([, share]) => share.documents >= MIN_DOCUMENTS)
    .map(([group, share]) => [group, shareOf(share)] as const);

/**
 * The groups a rule reports on a clear majority (LANGUAGE_OFF_MIN_SHARE) of human documents of in one language only, as
 * off_for keys ("legal (ja)"). A group already off in every language is left out, and a language with fewer than
 * LANGUAGE_MIN_DOCUMENTS there does not decide.
 */
export const languageOffs = (languages: LanguageShares | undefined, groupOffs: readonly string[]): string[] =>
  Object.entries(languages ?? {}).flatMap(([language, groups]) =>
    Object.entries(groups)
      .filter(([group, share]) => !groupOffs.includes(group) && share.documents >= LANGUAGE_MIN_DOCUMENTS && shareOf(share) >= LANGUAGE_OFF_MIN_SHARE)
      .map(([group]) => offKeyOf(group, language)),
  );

/** The languages a group is off in by an off_for key that names one. */
const offLanguagesIn = (group: string, offKeys: readonly string[]): string[] =>
  offKeys.map(offTargetOf).flatMap((target) => (target.id === group && target.language !== undefined ? [target.language] : []));

/**
 * The shares the rule runs at: each deciding group that is not off, and in a group off in some languages, each
 * language still on there with enough documents to decide.
 */
const runningShares = (measure: RuleMeasure, offKeys: readonly string[]): number[] =>
  decidingShares(measure).flatMap(([group, share]) => {
    if (offKeys.includes(group)) return [];
    const offLanguages = offLanguagesIn(group, offKeys);
    if (offLanguages.length === 0) return [share];
    return Object.entries(measure.languages ?? {}).flatMap(([language, groups]) => {
      const inLanguage = groups[group];
      return offLanguages.includes(language) || inLanguage === undefined || inLanguage.documents < MIN_DOCUMENTS ? [] : [shareOf(inLanguage)];
    });
  });

/**
 * Why the measurement cannot place the rule, or undefined when it can: no group has enough documents the rule ran on,
 * but one would have, counting the documents chaff skipped it on because what it needs was not there. A rule with no
 * evidence is not shown to be noisy, so it is neither demoted nor promoted.
 */
export const keptBySkips = (measure: Pick<RuleMeasure, "groups" | "skipped">): string | undefined => {
  const groups = new Set([...Object.keys(measure.groups), ...Object.keys(measure.skipped?.groups ?? {})]);
  const ran = (group: string): number => measure.groups[group]?.documents ?? 0;
  const skipped = (group: string): number => measure.skipped?.groups[group] ?? 0;
  if ([...groups].some((group) => ran(group) >= MIN_DOCUMENTS)) return undefined;
  const shortBySkips = [...groups].some((group) => skipped(group) > 0 && ran(group) + skipped(group) >= MIN_DOCUMENTS);
  return shortBySkips ? measure.skipped?.why : undefined;
};

/**
 * handOff: the groups the rule's off_for already turns it off for (a written reason, not a measurement), as off_for keys.
 * lowPrecision: the groups lowPrecisionGroups names for the rule.
 * keepOn: the off_for keys the rule file's keep_on keeps it on for, with a written reason; no off is written for them.
 * keepSeverity: the rule file's keep_severity gives a reason to run at its own level past the share line; the bench still decides.
 */
export const standingOf = (
  rule: RuleFacts,
  measure: RuleMeasure | undefined,
  handOff: ReadonlySet<string>,
  lowPrecision: readonly string[] = [],
  keepOn: readonly string[] = [],
  keepSeverity = false,
): Standing => {
  if (rule.layer === "L4") return { kind: "judge" };
  const kept = measure === undefined ? undefined : keptBySkips(measure);
  if (kept !== undefined) return { kind: "kept", why: kept };
  const shares = measure === undefined ? [] : decidingShares(measure);
  if (measure === undefined || shares.length === 0) return { kind: "experimental" };
  const crowded = shares.filter(([, share]) => share > OFF_MIN_SHARE).map(([group]) => group);
  const groupOffs = [...crowded, ...lowPrecision.filter((group) => !crowded.includes(group))];
  const off = [...groupOffs, ...languageOffs(measure.languages, groupOffs)].filter((key) => !isKeptOn(key, keepOn));
  const worst = Math.max(0, ...runningShares(measure, [...off, ...handOff]));
  return { kind: (keepSeverity || worst <= NORMAL_MAX_SHARE) && benchPasses(measure) ? "normal" : "info", off };
};

/**
 * The groups whose preset turns this rule off by hand (genres.yaml with the rule files' off_for), as off_for keys: a
 * group, or a group in one language. A measured off is the measurement's own output, not a reason: counting it would
 * let the previous --apply decide the next one.
 */
export const handOffGroups = (data: GenreData, rule: string, marks: readonly MeasuredOff[] = []): Set<string> => {
  const keys = data.groups.flatMap((group) => [
    ...(group.rules[rule] === "off" ? [group.id] : []),
    ...Object.entries(group.languageRules ?? {})
      .filter(([, levels]) => levels[rule] === "off")
      .map(([language]) => offKeyOf(group.id, language)),
  ]);
  return new Set(keys.filter((key) => !marks.some((mark) => mark.group === key && mark.rule === rule)));
};

const genresOf = (data: GenreData, group: string): string[] => data.genres.map((genre) => genre.id).filter((genre) => genre.split("/")[0] === group);

/**
 * A group off that `yarn rules:measure --apply` wrote into a rule file's off_for ("<group>: measured by yarn rules:measure").
 * group is the off_for key, which names a language when the off holds in one only ("legal (ja)").
 */
export type MeasuredOff = { readonly group: string; readonly rule: string };

const statusProblem = (rule: RuleFacts, standing: Standing): string[] => {
  if (rule.status === "deprecated" || standing.kind === "judge" || standing.kind === "kept") return [];
  const wanted = standing.kind === "experimental" ? "experimental" : "stable";
  return rule.status === wanted ? [] : [`${rule.id}: status is ${rule.status}, the measurement says ${wanted}`];
};

const severityProblem = (rule: RuleDefinition, standing: Standing): string[] =>
  standing.kind === "info" && severityAt(rule, "normal") !== "info" ? [`${rule.id}: reports at ${severityAt(rule, "normal")}, the measurement says info`] : [];

const offProblems = (rule: RuleFacts, standing: Standing, data: GenreData): string[] => {
  if (standing.kind !== "normal" && standing.kind !== "info") return [];
  return standing.off.flatMap((key) => {
    const target = offTargetOf(key);
    return genresOf(data, target.id)
      .filter((genre) => presetLevelsOf(data, genre, target.language)[rule.id] !== "off")
      .map((genre) => `${rule.id}: runs in ${genre}, the measurement says off for ${key}`);
  });
};

const unmeasuredOffs = (rule: RuleFacts, standing: Standing, marks: readonly MeasuredOff[]): string[] => {
  if (standing.kind === "kept") return [];
  const off = standing.kind === "normal" || standing.kind === "info" ? standing.off : [];
  return marks
    .filter((mark) => mark.rule === rule.id && !off.includes(mark.group))
    .map((mark) => `${rule.id}: its off_for turns it off for ${mark.group} as measured, the measurement no longer says so`);
};

/** Where a rule's status, severity and genre offs disagree with its standing. Empty when they agree. */
export const disagreements = (rule: RuleDefinition, standing: Standing, data: GenreData, marks: readonly MeasuredOff[]): string[] => [
  ...statusProblem(rule, standing),
  ...severityProblem(rule, standing),
  ...offProblems(rule, standing, data),
  ...unmeasuredOffs(rule, standing, marks),
];
