import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { ruleRenamesOf } from "../packages/chaff/src/rule-renames.ts";
import { oldIdsTaken, resolveRuleId } from "../packages/chaff/src/rule-id-resolution.ts";
import { lookUpRule } from "../packages/chaff/src/rule-lookup.ts";
import { withCurrentRuleIds } from "../packages/chaff/src/config/renamed-rules.ts";
import { configOf, type Config } from "../packages/chaff/src/config/load.ts";
import { settingWarnings } from "../packages/chaff/src/config/warnings.ts";
import { checkSource } from "../packages/chaff/src/check-source.ts";
import { rulesOf } from "../packages/chaff/src/custom/load.ts";
import { rubricWithCurrentIds } from "../packages/chaff/src/grade/rubric-renames.ts";
import type { Extensions } from "../packages/chaff/src/extension/load.ts";

// A team's custom rule may take a renamed rule's old id as its own. The team's rule keeps the id wherever an id is read,
// the old id is not mapped for it, and chaff warns once that the id no longer names the renamed rule. The renamed rule is
// the fixture copy of impossible-date (test/fixtures/renamed-rule/rules/), renamed from date-not-on-calendar.

const FIXTURE_RULES = loadRules("en", join(import.meta.dirname, "fixtures", "renamed-rule", "rules"));
const RENAMED = FIXTURE_RULES.find((rule) => rule.id === "calendar-date") ?? assert.fail("no fixture rule calendar-date");
const OLD_ID = "date-not-on-calendar";
const PATH = "/project/chaff.yaml";
const DOCUMENT = "# Notes\n\nThe review is on 2025-02-30. It is TBD.\n";

const EXTENSIONS: Extensions = { detectors: {}, rules: [RENAMED], lexicons: {}, styles: [], problems: [], pluginProblems: [] };

const TEAM_RULE = {
  id: OLD_ID,
  type: "pattern",
  pattern: "\\bTBD\\b",
  level: "error",
  name: "Left undecided",
  why: "A reader takes an undecided point as decided",
  how_to_fix: "Write who decides and by when",
  example: { before: "The launch date is TBD.", after: "The launch date is 1 October." },
};

const configFrom = (raw: Record<string, unknown>): Config => ({ ...configOf({ language: "en", ...raw }, PATH), extensions: EXTENSIONS });
const withTeamRule = (raw: Record<string, unknown> = {}): Config => configFrom({ custom_rules: [TEAM_RULE], ...raw });

const findingRules = async (config: Config): Promise<string[]> => {
  const check = await checkSource("/project/notes.md", DOCUMENT, config, { experimental: false, language: "en", genre: "business/report" });
  return check.applied.kept.map((finding) => finding.rule).filter((rule) => rule === OLD_ID || rule === RENAMED.id);
};

describe("resolveRuleId", () => {
  const team = { id: OLD_ID };

  it("an old id that a loaded rule has as its own names that rule", () => {
    assert.deepEqual(resolveRuleId(OLD_ID, [RENAMED, team]), { kind: "rule", id: OLD_ID });
  });

  it("an old id no loaded rule has still names the renamed rule", () => {
    assert.deepEqual(resolveRuleId(OLD_ID, [RENAMED]), { kind: "renamed", from: OLD_ID, to: RENAMED.id });
  });

  it("a live id names its rule, and an id nothing has is unknown", () => {
    assert.deepEqual(resolveRuleId(RENAMED.id, [RENAMED, team]), { kind: "rule", id: RENAMED.id });
    assert.deepEqual(resolveRuleId("no-such-rule", [RENAMED, team]), { kind: "unknown", id: "no-such-rule" });
  });

  it("no id, or an empty one, names nothing", () => {
    assert.deepEqual(resolveRuleId(undefined, [RENAMED]), { kind: "none" });
    assert.deepEqual(resolveRuleId("", [RENAMED]), { kind: "none" });
    assert.deepEqual(resolveRuleId(OLD_ID, []), { kind: "unknown", id: OLD_ID });
  });

  it("ruleRenamesOf maps an old id only while no loaded rule has it", () => {
    assert.equal(ruleRenamesOf([RENAMED]).get(OLD_ID), RENAMED.id);
    assert.equal(ruleRenamesOf([RENAMED, team]).has(OLD_ID), false);
  });
});

describe("oldIdsTaken", () => {
  it("names each rule that took an old id, with the rule the id was renamed to", () => {
    assert.deepEqual(oldIdsTaken([{ id: OLD_ID }], [RENAMED, { id: OLD_ID }]), [{ id: OLD_ID, renamedTo: RENAMED.id }]);
  });

  it("is empty for a rule whose id is no old id, and for none", () => {
    assert.deepEqual(oldIdsTaken([{ id: "team-tbd" }], [RENAMED, { id: "team-tbd" }]), []);
    assert.deepEqual(oldIdsTaken([], [RENAMED]), []);
    assert.deepEqual(oldIdsTaken([{ id: "" }], [RENAMED]), []);
  });
});

describe("a team rule that has a renamed rule's old id", () => {
  it("is loaded as the team's rule, not rejected", () => {
    assert.ok(rulesOf("en", withTeamRule()).some((rule) => rule.id === OLD_ID && rule.renamed_from === undefined));
  });

  it("is warned about once, naming the rule the old id was renamed to, in English and Japanese", () => {
    const config = withTeamRule();
    const rules = rulesOf("en", config);
    const about = (warnings: readonly string[]): string[] => warnings.filter((warning) => warning.includes(RENAMED.id));
    assert.deepEqual(about(settingWarnings(config, rules, "en")), [
      `${PATH} (custom_rules): ${OLD_ID} is your team's rule here; the rule chaff used to call ${OLD_ID} is now ${RENAMED.id}, so write ${RENAMED.id} to name that one`,
    ]);
    assert.deepEqual(about(settingWarnings(config, rules, "ja")), [
      `${PATH} (custom_rules): ${OLD_ID} はチームのルールとして読みます。以前 ${OLD_ID} と呼んでいた chaff のルールは ${RENAMED.id} です。そちらを指すときは ${RENAMED.id} と書いてください`,
    ]);
  });

  it("without the team rule there is no such warning", () => {
    const config = configFrom({});
    assert.deepEqual(
      settingWarnings(config, rulesOf("en", config), "en").filter((warning) => warning.includes("custom_rules")),
      [],
    );
  });

  it("chaff.yaml's rules: set the team's rule, and leave the renamed rule alone, with no rename warning", async () => {
    const config = withTeamRule({ rules: { [OLD_ID]: "off" } });
    assert.equal(withCurrentRuleIds(config, ruleRenamesOf(rulesOf("en", config))), config);
    assert.deepEqual(await findingRules(config), [RENAMED.id]);
    assert.deepEqual(await findingRules(withTeamRule()), [RENAMED.id, OLD_ID]);
  });

  it("a command names the team's rule, with no rename", () => {
    const found = lookUpRule(rulesOf("en", withTeamRule()), OLD_ID, "chaff explain");
    assert.equal(found.rule?.id, OLD_ID);
    assert.equal(found.rule?.renamed_from, undefined);
    assert.equal(found.renamed, undefined);
  });

  it("a grade rubric keeps the id as the team's", () => {
    const rubric = { rules: { [OLD_ID]: { max: 0 } } };
    const moved = rubricWithCurrentIds(rubric, ruleRenamesOf(rulesOf("en", withTeamRule())), { file: PATH, base: "grade." });
    assert.equal(moved.rubric, rubric);
    assert.deepEqual(moved.renamed, []);
  });
});
