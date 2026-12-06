import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { ruleRenamesOf, currentRuleId, withCurrentKeys } from "../packages/chaff/src/rule-renames.ts";
import { lookUpRule } from "../packages/chaff/src/rule-lookup.ts";
import { withCurrentRuleIds } from "../packages/chaff/src/config/renamed-rules.ts";
import { configOf, type Config } from "../packages/chaff/src/config/load.ts";
import { settingWarnings } from "../packages/chaff/src/config/warnings.ts";
import { readSuppressions } from "../packages/chaff/src/stet.ts";
import { checkSource } from "../packages/chaff/src/check-source.ts";
import { changeSetting } from "../packages/chaff/src/commands/rule-setting.ts";
import type { Extensions } from "../packages/chaff/src/extension/load.ts";
import type { Finding, RuleDefinition } from "../packages/chaff/src/plugin.ts";

// A renamed rule's old id is still read wherever an id is (chaff.yaml, stet, the commands that name a rule), mapped to the
// new id, with a warning naming it. No rule chaff ships has been renamed, so the rule here is a fixture: a copy of
// impossible-date (test/fixtures/renamed-rule/rules/) whose YAML says renamed_from.

const FIXTURE_RULES = loadRules("en", join(import.meta.dirname, "fixtures", "renamed-rule", "rules"));
const fixtureRule = (id: string): RuleDefinition => {
  const rule = FIXTURE_RULES.find((entry) => entry.id === id);
  if (rule === undefined) throw new Error(`no fixture rule ${id}`);
  return rule;
};
const RENAMED = fixtureRule("calendar-date");
const RENAMES = ruleRenamesOf(FIXTURE_RULES);
const PATH = "/project/chaff.yaml";
const DOCUMENT = "# Notes\n\nThe review is on 2025-02-30.\n";

const EXTENSIONS: Extensions = { detectors: {}, rules: [RENAMED], lexicons: {}, styles: [], problems: [], pluginProblems: [] };

const configFrom = (raw: Record<string, unknown>): Config => ({ ...configOf({ language: "en", ...raw }, PATH), extensions: EXTENSIONS });

const fixtureFindings = async (raw: Record<string, unknown>, source = DOCUMENT): Promise<Finding[]> => {
  const check = await checkSource("/project/notes.md", source, configFrom(raw), { experimental: false, language: "en", genre: "business/report" });
  return check.applied.kept.filter((finding) => finding.rule === RENAMED.id);
};

describe("renamed_from in a rule's YAML", () => {
  it("reads one old id or a list of them", () => {
    assert.deepEqual(RENAMED.renamed_from, ["date-not-on-calendar"]);
    assert.deepEqual(fixtureRule("calendar-day").renamed_from, ["day-not-on-calendar"]);
    assert.deepEqual(
      [...RENAMES],
      [
        ["date-not-on-calendar", "calendar-date"],
        ["day-not-on-calendar", "calendar-day"],
      ],
    );
  });

  it("a rule without it has no old id", () => {
    assert.equal(loadRules("en").find((rule) => rule.id === "impossible-date")?.renamed_from, undefined);
  });

  it("never takes an id a rule has today", () => {
    const renames = ruleRenamesOf([
      { id: "a", renamed_from: ["b"] },
      { id: "b", renamed_from: [] },
    ]);
    assert.equal(renames.size, 0);
    assert.equal(currentRuleId("b", renames), "b");
  });

  it("chaff's own rules name no live id and no old id twice", () => {
    const rules = loadRules("en");
    const live = new Set(rules.map((rule) => rule.id));
    const old = rules.flatMap((rule) => rule.renamed_from ?? []);
    assert.deepEqual(
      old.filter((id) => live.has(id)),
      [],
    );
    assert.equal(new Set(old).size, old.length);
  });
});

describe("an old id in chaff.yaml", () => {
  it("rules: sets the level of the rule under its new id, both ways", async () => {
    assert.equal((await fixtureFindings({})).length, 1);
    assert.equal((await fixtureFindings({ rules: { "date-not-on-calendar": "off" } })).length, 0);
    assert.equal((await fixtureFindings({ rules: { "calendar-date": "off" } })).length, 0);
  });

  it("by_path and allow read it too", async () => {
    assert.equal((await fixtureFindings({ by_path: [{ files: "*.md", rules: { "date-not-on-calendar": "off" } }] })).length, 0);
    assert.equal((await fixtureFindings({ allow: [{ text: "2025-02-30", rules: "date-not-on-calendar", reason: "a test date" }] })).length, 0);
    assert.equal((await fixtureFindings({ allow: [{ text: "2025-02-30", rules: ["impossible-date"], reason: "another rule" }] })).length, 1);
  });

  it("is moved under rules, options, by_path and allow, and each place is kept for the warning", () => {
    const moved = withCurrentRuleIds(
      configOf(
        {
          rules: { "date-not-on-calendar": "strict", "day-not-on-calendar": 3 },
          options: { "date-not-on-calendar": { x: 1 } },
          by_path: [{ files: "a/*.md", rules: { "date-not-on-calendar": "off" } }],
          allow: [{ text: "x", rules: ["date-not-on-calendar"], reason: "r" }],
        },
        PATH,
      ),
      RENAMES,
    );
    assert.deepEqual(moved.rules, { "calendar-date": "strict", "calendar-day": "normal" });
    assert.deepEqual(moved.limits, { "calendar-day": 3 });
    assert.deepEqual(moved.options, { "calendar-date": { x: 1 } });
    assert.deepEqual(moved.byPath[0]?.rules, { "calendar-date": "off" });
    assert.deepEqual(moved.allow, [{ text: "x", rules: ["calendar-date"], reason: "r" }]);
    assert.deepEqual(
      moved.renamedRules?.map((use) => [use.where, use.from, use.to]),
      [
        [`${PATH} (rules)`, "date-not-on-calendar", "calendar-date"],
        [`${PATH} (rules)`, "day-not-on-calendar", "calendar-day"],
        [`${PATH} (by_path a/*.md)`, "date-not-on-calendar", "calendar-date"],
        [`${PATH} (allow)`, "date-not-on-calendar", "calendar-date"],
      ],
    );
  });

  it("the new id wins where both are written", () => {
    assert.deepEqual(withCurrentKeys({ "date-not-on-calendar": "off", "calendar-date": "strict" }, RENAMES), { "calendar-date": "strict" });
    assert.deepEqual(withCurrentKeys({ "calendar-date": "strict", "date-not-on-calendar": "off" }, RENAMES), { "calendar-date": "strict" });
  });

  it("settings that name no old id are left as they are, so reading them twice changes nothing", () => {
    const config = configOf({ rules: { "calendar-date": "off", "impossible-date": "strict" } }, PATH);
    assert.equal(withCurrentRuleIds(config, RENAMES), config);
    const once = withCurrentRuleIds(configOf({ rules: { "date-not-on-calendar": "off" } }, PATH), RENAMES);
    assert.equal(withCurrentRuleIds(once, RENAMES), once);
  });

  it("is warned about with the new id, and not reported as unknown", () => {
    const moved = withCurrentRuleIds(configOf({ rules: { "date-not-on-calendar": "off", "no-such-rule": "off" } }, PATH), RENAMES);
    const warnings = settingWarnings(moved, [...loadRules("en"), RENAMED], "en");
    assert.deepEqual(
      warnings.filter((warning) => warning.includes("calendar")),
      [`${PATH} (rules): date-not-on-calendar is now named calendar-date; write calendar-date (date-not-on-calendar still works until 2.0.0)`],
    );
    assert.ok(warnings.some((warning) => warning.includes("no rule named no-such-rule")));
    assert.ok(!warnings.some((warning) => warning.includes("no rule named date-not-on-calendar")));
  });
});

describe("an old id in a stet", () => {
  it("silences the rule under its new id, with a renamed-rule problem naming it", async () => {
    const stetted = "# Notes\n\n<!-- stet: date-not-on-calendar — a test date -->\nThe review is on 2025-02-30.\n";
    assert.equal((await fixtureFindings({}, stetted)).length, 0);
    const read = readSuppressions(stetted, new Map([[RENAMED.id, { showsMatched: true }]]), RENAMES);
    assert.deepEqual(read.suppressions[0]?.rules, ["calendar-date"]);
    assert.deepEqual(read.problems, [{ kind: "renamed-rule", line: 3, rule: "date-not-on-calendar", to: "calendar-date" }]);
  });

  it("a matched text under the old id moves too", () => {
    const read = readSuppressions('<!-- stet: date-not-on-calendar["2025-02-30"] -->\nx\n', undefined, RENAMES);
    assert.deepEqual(read.suppressions[0]?.matching, { "calendar-date": ["2025-02-30"] });
  });

  it("without renames, an old id is an unknown rule and silences nothing", () => {
    const read = readSuppressions("<!-- stet: date-not-on-calendar -->\nx\n", new Map([[RENAMED.id, { showsMatched: true }]]));
    assert.deepEqual(read.suppressions[0]?.rules, ["date-not-on-calendar"]);
    assert.deepEqual(read.problems, [{ kind: "unknown-rule", line: 1, rule: "date-not-on-calendar" }]);
  });
});

describe("an old id on the command line", () => {
  it("names the renamed rule, with the rename to warn about", () => {
    const rules = [...loadRules("en"), RENAMED];
    assert.deepEqual(lookUpRule(rules, "date-not-on-calendar", "chaff explain"), {
      rule: RENAMED,
      renamed: { where: "chaff explain", from: "date-not-on-calendar", to: "calendar-date" },
    });
    assert.deepEqual(lookUpRule(rules, "calendar-date", "chaff explain"), { rule: RENAMED });
    assert.deepEqual(lookUpRule(rules, "no-such-rule", "chaff explain"), { rule: undefined });
    assert.deepEqual(lookUpRule(rules, undefined, "chaff explain"), { rule: undefined });
  });

  it("relax writes the new id over the old one, keeping its place, and warns", () => {
    const dir = mkdtempSync(join(tmpdir(), "chaff-renamed-"));
    writeFileSync(join(dir, "chaff.yaml"), "rules:\n  # the dates in our minutes\n  date-not-on-calendar: off\n  max-sentence-length: relaxed\n");
    const errors: string[] = [];
    const saved = { cwd: process.cwd(), error: console.error, log: console.log };
    process.chdir(dir);
    console.error = (...parts: unknown[]) => errors.push(parts.join(" "));
    console.log = () => undefined;
    try {
      assert.equal(changeSetting(configFrom({}), "relaxed", "date-not-on-calendar", "fewer findings"), 0);
    } finally {
      process.chdir(saved.cwd);
      console.error = saved.error;
      console.log = saved.log;
    }
    const written = readFileSync(join(dir, "chaff.yaml"), "utf8");
    assert.match(written, /# the dates in our minutes\n {2}calendar-date: relaxed/u);
    assert.doesNotMatch(written, /date-not-on-calendar/u);
    assert.deepEqual(errors, [
      "chaff: chaff relax: date-not-on-calendar is now named calendar-date; write calendar-date (date-not-on-calendar still works until 2.0.0)",
    ]);
  });
});
