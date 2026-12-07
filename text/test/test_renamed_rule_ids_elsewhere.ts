import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { ruleRenamesOf } from "../packages/chaff/src/rule-renames.ts";
import { configOf, type Config } from "../packages/chaff/src/config/load.ts";
import { withCurrentRuleIds } from "../packages/chaff/src/config/renamed-rules.ts";
import { withStyle } from "../packages/chaff/src/config/style.ts";
import { styleOf } from "../packages/chaff/src/style-parse.ts";
import { checkSource } from "../packages/chaff/src/check-source.ts";
import { loadStyles } from "../packages/chaff/src/style-load.ts";
import { runEval } from "../packages/chaff/src/commands/eval.ts";
import { runFeedback, type Checked } from "../packages/chaff/src/commands/feedback.ts";
import { runGrade } from "../packages/chaff/src/commands/grade.ts";
import { grade } from "../packages/chaff/src/grade-api.ts";
import { rubricWithCurrentIds } from "../packages/chaff/src/grade/rubric-renames.ts";
import type { Extensions } from "../packages/chaff/src/extension/load.ts";
import type { RuleDefinition } from "../packages/chaff/src/plugin.ts";

// An old rule id in the places test_renamed_rule_ids.ts does not cover: eval --rule, feedback --rule, a grade rubric's
// keys and a style. Each reads it as the new id, with the warning the other places give. The renamed rule is the fixture
// copy of impossible-date (test/fixtures/renamed-rule/rules/).

const FIXTURE_RULES = loadRules("en", join(import.meta.dirname, "fixtures", "renamed-rule", "rules"));
const RENAMED = FIXTURE_RULES.find((rule) => rule.id === "calendar-date") ?? assert.fail("no fixture rule calendar-date");
const RENAMES = ruleRenamesOf(FIXTURE_RULES);
const PATH = "/project/chaff.yaml";
const DOCUMENT = "# Notes\n\nThe review is on 2025-02-30.\n";
const WARNING = (where: string): string =>
  `chaff: ${where}: date-not-on-calendar is now named calendar-date; write calendar-date (date-not-on-calendar still works until 2.0.0)`;

const EXTENSIONS: Extensions = { detectors: {}, rules: [RENAMED], lexicons: {}, styles: [], problems: [], pluginProblems: [] };

const configFrom = (raw: Record<string, unknown>): Config => ({ ...configOf({ language: "en", ...raw }, PATH), extensions: EXTENSIONS });

const flag = (argv: readonly string[], name: string): string | undefined => {
  const at = argv.indexOf(name);
  return at === -1 ? undefined : argv[at + 1];
};

/** Runs a command with stdout and stderr caught; stderr's lines come back. */
const caught = async (run: () => Promise<number>): Promise<{ code: number; errors: string[] }> => {
  const errors: string[] = [];
  const saved = { error: console.error, log: console.log };
  console.error = (...parts: unknown[]) => errors.push(parts.join(" "));
  console.log = () => undefined;
  try {
    return { code: await run(), errors };
  } finally {
    console.error = saved.error;
    console.log = saved.log;
  }
};

const documentIn = (dir: string, name: string, text: string): string => {
  const path = join(dir, name);
  writeFileSync(path, text, "utf8");
  return path;
};

const fixtureCount = async (config: Config): Promise<number> => {
  const check = await checkSource("/project/notes.md", DOCUMENT, config, { experimental: false, language: "en", genre: "business/report" });
  return check.applied.kept.filter((finding) => finding.rule === RENAMED.id).length;
};

describe("an old id in eval --rule", () => {
  it("measures the rule under its new id, and warns", async () => {
    const dir = mkdtempSync(join(tmpdir(), "chaff-renamed-eval-"));
    const path = documentIn(dir, "notes.md", DOCUMENT);
    const argv = ["eval", path, "--rule", "date-not-on-calendar", "--genre", "business/report"];
    const context = { config: configFrom({}), resolveGenre: () => ({ genre: "business/report", from: "--genre" }), flag, ui: "en" as const };
    const result = await caught(() => runEval([path], argv, context));
    assert.equal(result.code, 0);
    assert.deepEqual(result.errors, [WARNING("chaff eval --rule")]);
  });
});

describe("an old id in feedback --rule", () => {
  it("picks the finding of the rule under its new id, and warns", async () => {
    const dir = mkdtempSync(join(tmpdir(), "chaff-renamed-feedback-"));
    const path = documentIn(dir, "notes.md", DOCUMENT);
    const check = await checkSource(path, DOCUMENT, configFrom({}), { experimental: false, language: "en", genre: "business/report" });
    const checked: Checked = {
      findings: check.applied.kept,
      rules: check.rules,
      language: "en",
      genre: "business/report",
      genreFrom: "--genre",
      skipped: [],
      conditions: [],
    };
    const context = { cwd: dir, ui: "en" as const, version: "0", runtime: "test", flag, check: () => Promise.resolve(checked), settingsOf: () => undefined };
    const result = await caught(() => runFeedback([path], ["feedback", path, "--rule", "date-not-on-calendar"], context));
    assert.equal(result.code, 0);
    assert.deepEqual(result.errors, [WARNING("chaff feedback --rule")]);
  });
});

describe("an old id among a grade rubric's rules", () => {
  it("is moved to the new id, at the top level and in each task, with where it was", () => {
    const moved = rubricWithCurrentIds(
      { rules: { "date-not-on-calendar": { max: 0 } }, tasks: { short: { rules: { "date-not-on-calendar": { weight: 2 }, "impossible-date": { max: 1 } } } } },
      RENAMES,
      { file: "chaff.yaml", base: "grade." },
    );
    assert.deepEqual(moved.rubric?.rules, { "calendar-date": { max: 0 } });
    assert.deepEqual(moved.rubric?.tasks?.["short"]?.rules, { "calendar-date": { weight: 2 }, "impossible-date": { max: 1 } });
    assert.deepEqual(
      moved.renamed.map((use) => [use.where, use.from, use.to]),
      [
        ["chaff.yaml (grade.rules)", "date-not-on-calendar", "calendar-date"],
        ["chaff.yaml (grade.tasks.short.rules)", "date-not-on-calendar", "calendar-date"],
      ],
    );
  });

  const PLACE = { file: "rubric.yaml", base: "" };

  it("a rubric with no old id, or none at all, comes back as it is", () => {
    const rubric = { rules: { "calendar-date": { max: 0 } } };
    assert.equal(rubricWithCurrentIds(rubric, RENAMES, PLACE).rubric, rubric);
    assert.deepEqual(rubricWithCurrentIds(undefined, RENAMES, PLACE), { rubric: undefined, renamed: [] });
  });

  it("fails an output by the rule under its new id, through grade()", async () => {
    const result = await grade(DOCUMENT, {
      config: configFrom({ grade: { rules: { "date-not-on-calendar": { max: 0 } } } }),
      language: "en",
      genre: "business/report",
    });
    assert.equal(result.pass, false);
    assert.ok(result.failedBecause.some((reason) => reason.startsWith("rules.calendar-date")));
    assert.ok(!result.notRun.some((entry) => entry.rule === "date-not-on-calendar"));
  });

  it("chaff grade warns once, and does not call the old id unknown", async () => {
    const dir = mkdtempSync(join(tmpdir(), "chaff-renamed-grade-"));
    const path = documentIn(dir, "outputs.jsonl", `${JSON.stringify({ id: "a", output: DOCUMENT, language: "en", genre: "business/report" })}\n`);
    const config = configFrom({ grade: { rules: { "date-not-on-calendar": { max: 0 } } } });
    const result = await caught(() => runGrade(["grade", path], { config, flag, ui: "en" }));
    assert.equal(result.code, 1);
    assert.deepEqual(result.errors, [WARNING(`${PATH} (grade.rules)`)]);
  });
});

describe("an old id in a style", () => {
  const styleWith = (rules: Record<string, string>): ReturnType<typeof styleOf> =>
    styleOf(
      {
        id: "house",
        name: { ja: "社内", en: "House" },
        summary: { ja: "社内", en: "House" },
        source: { title: { ja: "社内", en: "House" }, url: "https://example.com/" },
        rules,
      },
      "house.yaml",
    );
  const styled = (raw: Record<string, unknown>, rules: Record<string, string>): Config => withStyle(configFrom({ style: "house", ...raw }), [styleWith(rules)]);

  it("sets the level of the rule under its new id, warned about as the style's", () => {
    const moved = withCurrentRuleIds(styled({}, { "date-not-on-calendar": "off" }), RENAMES);
    assert.deepEqual(moved.rules, { "calendar-date": "off" });
    assert.deepEqual(moved.applied?.levelsFrom, ["calendar-date"]);
    assert.deepEqual(
      moved.renamedRules?.map((use) => [use.where, use.from, use.to]),
      [["style: house", "date-not-on-calendar", "calendar-date"]],
    );
  });

  it("chaff.yaml still wins over the style, whichever of them writes the old id", async () => {
    assert.equal(await fixtureCount(styled({}, { "date-not-on-calendar": "off" })), 0);
    assert.equal(await fixtureCount(styled({ rules: { "date-not-on-calendar": "normal" } }, { "calendar-date": "off" })), 1);
    assert.equal(await fixtureCount(styled({ rules: { "calendar-date": "normal" } }, { "date-not-on-calendar": "off" })), 1);
  });

  it("a style's options and limits move too", () => {
    const config = configFrom({ style: "house" });
    const applied = {
      style: "house",
      levelsFrom: ["date-not-on-calendar"],
      options: { "date-not-on-calendar": { x: 1 } },
      limits: { "date-not-on-calendar": { en: 3 } },
    };
    const moved = withCurrentRuleIds({ ...config, rules: { "date-not-on-calendar": "strict" }, applied }, RENAMES);
    assert.deepEqual(moved.applied?.options, { "calendar-date": { x: 1 } });
    assert.deepEqual(moved.applied?.limits, { "calendar-date": { en: 3 } });
  });

  it("chaff's own styles name no old id", () => {
    const rules: readonly RuleDefinition[] = loadRules("en");
    const old = new Set(rules.flatMap((rule) => rule.renamed_from ?? []));
    const named = loadStyles().flatMap((style) => [...Object.keys(style.rules), ...Object.keys(style.options), ...Object.keys(style.limits)]);
    assert.deepEqual(
      named.filter((id) => old.has(id)),
      [],
    );
  });
});
