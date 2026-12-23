import type { RewritePair } from "../rule-guide.ts";
import { shapeMeasures } from "../outline/render.ts";
import { OUTLINE_TEXT } from "../outline/text.ts";
import { uiLanguageOf } from "../ui.ts";
import type { AiScoreSummary, FixPlan, PhraseHint, PlanSpot, RulePlan } from "./plan.ts";
import { FIX_PLAN_TEXT, type FixPlanText } from "./text.ts";
import { STRUCTURE_TARGET_TEXT } from "./structure-target-text.ts";
import { DEFAULT_DEPTH, depthMeaning } from "../rewrite-depth.ts";

/** A phrase quoted the way the document's language quotes: 「…」 in Japanese, "…" otherwise. */
const quoted = (text: string, language: string): string => (language === "ja" ? `「${text}」` : `"${text}"`);

const bullets = (items: readonly string[]): string[] => items.map((item) => `- ${item}`);

/** Each line of a passage as a Markdown quotation, so a list inside it stays a list and does not join the plan's own. */
const blockquote = (passage: string): string[] =>
  passage
    .trimEnd()
    .split("\n")
    .map((line) => (line === "" ? ">" : `> ${line}`));

const labelled = (label: string, lines: readonly string[]): string[] => (lines.length === 0 ? [] : ["", `**${label}**`, "", ...lines]);

const pairLines = (pair: RewritePair | undefined, text: FixPlanText): string[] =>
  pair === undefined ? [] : [`${text.before}:`, "", ...blockquote(pair.before), "", `${text.after}:`, "", ...blockquote(pair.after)];

const hintLine = (hint: PhraseHint, language: string): string => `- ${quoted(hint.phrase, language)} → ${hint.rewrite}`;

const spotLines = (spot: PlanSpot, text: FixPlanText, language: string): string[] => [
  `- ${text.at(spot.line)}: ${quoted(spot.quote, language)}`,
  `  ${spot.message}`,
];

const rulePlanLines = (rule: RulePlan, text: FixPlanText, language: string): string[] => [
  "",
  `### \`${rule.rule}\` ${rule.name}`,
  "",
  ...(rule.depth === DEFAULT_DEPTH ? [] : [`**${text.ruleDepth}**: ${rule.depth}`, ""]),
  `**${text.direction}**: ${rule.direction}`,
  ...labelled(text.keep, bullets(rule.keep)),
  ...labelled(text.avoid, bullets(rule.avoid)),
  ...labelled(text.example, pairLines(rule.pair, text)),
  ...labelled(
    text.phrases,
    rule.hints.map((hint) => hintLine(hint, language)),
  ),
  ...labelled(
    text.spots,
    rule.spots.flatMap((spot) => spotLines(spot, text, language)),
  ),
];

const depthLines = (plan: FixPlan, text: FixPlanText): string[] => {
  const { depth } = plan.mode;
  if (depth === undefined) return [];
  const setBy = plan.chosenDepth === undefined ? "" : text.depthSetBy[plan.chosenDepth.from];
  return [text.depthLine(depth, depthMeaning(depth, uiLanguageOf(plan.language)), setBy), ""];
};

const modeNameOf = ({ mode }: FixPlan, text: FixPlanText): string => (mode.reason === "signs-need-reading" ? text.readForSigns : text.modeName[mode.mode]);

const modeLines = (plan: FixPlan, text: FixPlanText): string[] => [
  "",
  `## ${text.modeHeading}: ${modeNameOf(plan, text)}`,
  "",
  text.modeReason[plan.mode.reason],
  "",
  ...depthLines(plan, text),
  ...bullets(text.modeWays),
];

/** The rules a chosen depth leaves out, named with their depth, so their findings are not taken for fixed. */
const deeperLines = (plan: FixPlan, text: FixPlanText): string[] => {
  if (plan.deeper.length === 0 || plan.chosenDepth === undefined) return [];
  return [
    "",
    `## ${text.deeperHeading}`,
    "",
    text.deeperNote(plan.chosenDepth.depth),
    "",
    ...bullets(plan.deeper.map((rule) => `\`${rule.rule}\` ${rule.name}: ${text.deeperLine(rule.depth, rule.spots)}`)),
  ];
};

const signalLines = (plan: FixPlan, text: FixPlanText): string[] => {
  const outline = text.outlineLine(shapeMeasures(plan.outline.shape, plan.outline.unit, OUTLINE_TEXT[uiLanguageOf(plan.language)]));
  const said = plan.signals.length === 0 ? [text.noSignals, ""] : [];
  return ["", `## ${text.signalsHeading}`, "", ...said, ...bullets([...plan.signals.map((signal) => `\`${signal.rule}\`: ${signal.message}`), outline])];
};

/** The structure score and, for each measure past the human limit, the target from the baseline; then when to stop. */
const structureLines = (plan: FixPlan): string[] => {
  const text = STRUCTURE_TARGET_TEXT[uiLanguageOf(plan.language)];
  const targets = plan.targets.map((target) => text.target[target.id](target));
  const stop = targets.length === 0 ? [] : ["", text.stop(plan.structure.limit)];
  return [
    "",
    `## ${text.heading}`,
    "",
    text.score(plan.structure.score, plan.structure.limit, plan.structure.compared),
    "",
    ...(targets.length === 0 ? [text.noTargets] : bullets(targets)),
    ...stop,
  ];
};

const notRunLines = (plan: FixPlan, text: FixPlanText): string[] => {
  const note = plan.experimental ? [] : [text.notExperimental];
  const listed = plan.notRun;
  if (note.length === 0 && listed.length === 0) return [];
  return [
    "",
    `## ${text.notRunHeading}`,
    "",
    ...note,
    ...(note.length > 0 && listed.length > 0 ? [""] : []),
    ...bullets(listed.map((skipped) => `\`${skipped.rule}\`: ${skipped.why}`)),
  ];
};

const checkLines = (plan: FixPlan, text: FixPlanText): string[] => [
  "",
  `## ${text.checksHeading}`,
  "",
  text.saveAs(plan.rewrittenPath),
  "",
  "```bash",
  ...plan.checks,
  "```",
  "",
  text.checksNote,
];

/** The genre's guide, first: the instruction the rewrite is held to. Nothing when the genre was not set or the guide is off. */
const guideLines = (plan: FixPlan, text: FixPlanText): string[] => {
  const { guide } = plan;
  if (guide === null) return [];
  const rules = guide.rules.length === 0 ? [] : ["", text.guideRules(guide.rules.map((rule) => `\`${rule}\``).join(", "))];
  return [`## ${text.guideHeading(guide.name, guide.genre)}`, "", text.guideLead, "", ...bullets(guide.lines), ...rules, ""];
};

const scoreText = (score: AiScoreSummary, text: FixPlanText): string =>
  score.level === null ? text.notScoredLine(score.notScored ?? "") : text.aiScoreLine(score.level, score.signs, score.compared, score.shown.join(", "));

/** The score's level, or the reason it has none, for the before → after line. */
const levelText = (score: AiScoreSummary | null): string => score?.level ?? score?.notScored ?? "-";

const aiScoreLines = (plan: FixPlan, text: FixPlanText): string[] =>
  plan.aiScore === null
    ? []
    : [
        "",
        `## ${text.aiScoreHeading}`,
        "",
        ...bullets([scoreText(plan.aiScore, text), text.aiRulesLine(plan.aiRules.map((rule) => `\`${rule}\``).join(", "))]),
      ];

/** What the rewrite changed against --before's original: the score before and after, and every rule whose findings rose. */
const sinceLines = (plan: FixPlan, text: FixPlanText): string[] => {
  const { since } = plan;
  if (since === null) return [];
  const score = plan.aiScore === null ? [] : [text.sinceScore(levelText(since.aiScore), levelText(plan.aiScore)), ""];
  const risen =
    since.risen.length === 0
      ? [text.noneRisen]
      : [text.risenLead, "", ...bullets(since.risen.map((rule) => `\`${rule.rule}\`: ${text.risenLine(rule.before, rule.after)}`))];
  return ["", `## ${text.sinceHeading(since.path)}`, "", ...score, ...risen];
};

const stopLines = (plan: FixPlan, text: FixPlanText): string[] => (plan.allSigns ? ["", `## ${text.stopHeading}`, "", ...bullets(text.stopLines)] : []);

/** The constraints; with --all-ai-signs the last one loops to the stop conditions instead of stopping at two passes. */
const constraintsOf = (plan: FixPlan, text: FixPlanText): readonly string[] =>
  plan.allSigns ? [...text.constraints.slice(0, -1), text.loopConstraint] : text.constraints;

const textOf = (plan: FixPlan): FixPlanText => FIX_PLAN_TEXT[uiLanguageOf(plan.language)];

/** The plan as Markdown, in the document's language: what an agent reads before rewriting. */
export const renderFixPlanMarkdown = (plan: FixPlan): string => {
  const text = textOf(plan);
  return [
    `# ${text.title(plan.path)}`,
    "",
    text.about(plan.language, plan.genre),
    "",
    text.intro,
    "",
    ...guideLines(plan, text),
    `## ${text.constraintsHeading}`,
    "",
    ...constraintsOf(plan, text).map((constraint, index) => `${String(index + 1)}. ${constraint}`),
    ...modeLines(plan, text),
    ...signalLines(plan, text),
    ...aiScoreLines(plan, text),
    ...sinceLines(plan, text),
    ...structureLines(plan),
    ...(plan.rules.length === 0 ? [] : ["", `## ${text.rulesHeading}`]),
    ...plan.rules.flatMap((rule) => rulePlanLines(rule, text, plan.language)),
    ...deeperLines(plan, text),
    ...notRunLines(plan, text),
    ...checkLines(plan, text),
    ...stopLines(plan, text),
  ].join("\n");
};

/** The same plan as JSON, with the constraints and the mode's reason in the document's language. */
export const renderFixPlanJson = (plan: FixPlan): string => {
  const text = textOf(plan);
  return JSON.stringify(
    {
      ...plan,
      constraints: constraintsOf(plan, text),
      mode: { ...plan.mode, name: modeNameOf(plan, text), why: text.modeReason[plan.mode.reason] },
      ...(plan.allSigns ? { stop: text.stopLines } : {}),
    },
    null,
    2,
  );
};
