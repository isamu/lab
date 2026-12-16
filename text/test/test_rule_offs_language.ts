import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseGenres, presetLevelsOf, withRuleOffs } from "../packages/chaff/src/genre-parse.ts";
import { offKeyOf, offTargetOf } from "../packages/chaff/src/rule-offs.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { LANGUAGE_MIN_DOCUMENTS, MIN_DOCUMENTS, handOffGroups, languageOffs, standingOf } from "../scripts/rule-policy.ts";
import { isKeptOn, keepOnOf } from "../scripts/keep-on.ts";
import { genreDataOf, keepOn, readGenresText } from "../scripts/rules-measure-files.ts";
import { languageShares, type RuleMeasure } from "../scripts/rules-measure-score.ts";
import { MEASURED, measuredOffsOf, withMeasuredOffs } from "../scripts/rules-apply.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter, RuleDefinition } from "../packages/chaff/src/plugin.ts";

// off_for can turn a rule off for a group in one language only ("legal (ja)"), and the measurement decides it per language
// when the rule ran in more than one. Self-written text.

const localized = (text: string): { ja: string; en: string } => ({ ja: `${text}（ja）`, en: text });

const TOY = parseGenres({
  groups: [
    { id: "legal", name: localized("Legal") },
    { id: "blog", name: localized("Blog") },
  ],
  genres: [
    { id: "legal/contract", name: localized("Contract"), summary: localized("Contracts"), rules: { "back-on": "normal" } },
    { id: "blog/tech", name: localized("Tech"), summary: localized("Articles") },
  ],
});

const off = (rule: string, target: string): { rule: string; target: string; reason: string } => ({ rule, target, reason: "why" });

describe("an off_for key that names a language", () => {
  it("reads the group or genre and the language, and a key without one as every language", () => {
    assert.deepEqual(offTargetOf("legal (ja)"), { id: "legal", language: "ja" });
    assert.deepEqual(offTargetOf("legal/contract (en)"), { id: "legal/contract", language: "en" });
    assert.deepEqual(offTargetOf("legal"), { id: "legal", language: undefined });
    assert.deepEqual(offTargetOf("legal (japanese)"), { id: "legal (japanese)", language: undefined });
    assert.deepEqual(offTargetOf("legal(ja)"), { id: "legal(ja)", language: undefined });
    assert.equal(offKeyOf("legal", "ja"), "legal (ja)");
    assert.equal(offKeyOf("legal"), "legal");
  });

  it("turns the rule off for a document in that language only", () => {
    const data = withRuleOffs(TOY, [off("x", "legal (ja)")]);
    assert.equal(presetLevelsOf(data, "legal/contract", "ja")["x"], "off");
    assert.equal(presetLevelsOf(data, "legal/contract", "en")["x"], undefined);
    assert.equal(presetLevelsOf(data, "legal/contract")["x"], undefined);
    assert.equal(presetLevelsOf(data, "blog/tech", "ja")["x"], undefined);
  });

  it("keeps an off for every language in force for each language", () => {
    const data = withRuleOffs(TOY, [off("x", "legal"), off("y", "blog/tech (en)")]);
    assert.equal(presetLevelsOf(data, "legal/contract", "ja")["x"], "off");
    assert.equal(presetLevelsOf(data, "legal/contract", "en")["x"], "off");
    assert.equal(presetLevelsOf(data, "blog/tech", "en")["y"], "off");
    assert.equal(presetLevelsOf(data, "blog/tech", "ja")["y"], undefined);
  });

  it("refuses a language chaff does not read, an unknown group, and a clash with genres.yaml", () => {
    assert.throws(() => withRuleOffs(TOY, [off("x", "legal (fr)")]), /legal \(fr\), in a language chaff does not read/u);
    assert.throws(() => withRuleOffs(TOY, [off("x", "nowhere (ja)")]), /no group or genre/u);
    assert.throws(() => withRuleOffs(TOY, [off("back-on", "legal/contract (ja)")]), /both set its level/u);
  });

  it("is a hand off for the measurement unless --apply wrote it", () => {
    const data = withRuleOffs(TOY, [off("x", "legal (ja)")]);
    assert.deepEqual([...handOffGroups(data, "x")], ["legal (ja)"]);
    assert.deepEqual([...handOffGroups(data, "x", [{ group: "legal (ja)", rule: "x" }])], []);
  });
});

/** A group of `documents` documents the rule reports on `fired` of. */
const share = (fired: number, documents = 20): { documents: number; fired: number } => ({ documents, fired });

describe("languageOffs", () => {
  it("names a group the rule reports on most documents of in one language", () => {
    assert.deepEqual(languageOffs({ ja: { legal: share(12) }, en: { legal: share(2) } }, []), ["legal (ja)"]);
    assert.deepEqual(languageOffs({ ja: { legal: share(2) }, en: { legal: share(15) } }, []), ["legal (en)"]);
  });

  it("names nothing at half or below, for a group already off, or for a language with too few documents", () => {
    assert.deepEqual(languageOffs({ ja: { legal: share(10) }, en: { legal: share(0) } }, []), []);
    assert.deepEqual(languageOffs({ ja: { legal: share(20) }, en: { legal: share(20) } }, ["legal"]), []);
    assert.deepEqual(languageOffs({ ja: { legal: share(LANGUAGE_MIN_DOCUMENTS - 1, LANGUAGE_MIN_DOCUMENTS - 1) } }, []), []);
    assert.deepEqual(languageOffs({ en: { docs: share(7, MIN_DOCUMENTS + 1) } }, []), []);
    assert.deepEqual(languageOffs({ ja: { legal: share(11, 21) } }, []), []);
    assert.deepEqual(languageOffs({ ja: { legal: share(12, 21) } }, []), ["legal (ja)"]);
    assert.deepEqual(languageOffs({ ja: { legal: share(LANGUAGE_MIN_DOCUMENTS, LANGUAGE_MIN_DOCUMENTS) } }, []), ["legal (ja)"]);
    assert.deepEqual(languageOffs(undefined, []), []);
    assert.deepEqual(languageOffs({}, []), []);
  });
});

const RULE: Pick<RuleDefinition, "id" | "layer" | "status"> = { id: "some-rule", layer: "L2", status: "stable" };
const NONE: ReadonlySet<string> = new Set();

describe("standingOf with shares per language", () => {
  const legal: RuleMeasure = {
    groups: { legal: share(14, 34), blog: share(0) },
    languages: { ja: { legal: share(12, 20) }, en: { legal: share(2, 14) } },
  };

  it("turns the group off in the crowded language only, and runs at the other language's share", () => {
    assert.deepEqual(standingOf(RULE, legal, NONE), { kind: "info", off: ["legal (ja)"] });
    const quiet: RuleMeasure = { ...legal, languages: { ja: { legal: share(12, 20) }, en: { legal: share(1, 14) } } };
    assert.deepEqual(standingOf(RULE, quiet, NONE), { kind: "normal", off: ["legal (ja)"] });
  });

  it("turns a group crowded as a whole off in every language, with no second entry per language", () => {
    const crowded: RuleMeasure = { groups: { legal: share(30, 34) }, languages: { ja: { legal: share(19, 20) }, en: { legal: share(11, 14) } } };
    assert.deepEqual(standingOf(RULE, crowded, NONE), { kind: "normal", off: ["legal"] });
  });

  it("decides as before for a rule measured in one language", () => {
    assert.deepEqual(standingOf(RULE, { groups: legal.groups }, NONE), { kind: "info", off: [] });
  });
});

describe("keep_on", () => {
  const GROUPS = ["legal", "technical"];

  it("names a group, or a group in one language, the rule stays on for", () => {
    assert.deepEqual(keepOnOf("x", { "technical (en)": "Why.", legal: "Why." }, GROUPS), ["technical (en)", "legal"]);
    assert.deepEqual(keepOnOf("x", undefined, GROUPS), []);
    assert.deepEqual(keepOnOf("x", {}, GROUPS), []);
  });

  it("refuses a key without a reason, an unknown group or language, and a list", () => {
    assert.throws(() => keepOnOf("x", { legal: " " }, GROUPS), /keep_on\.legal needs a reason/u);
    assert.throws(() => keepOnOf("x", { poetry: "why" }, GROUPS), /names poetry, which is no group/u);
    assert.throws(() => keepOnOf("x", { "legal (fr)": "why" }, GROUPS), /in a language chaff does not read/u);
    assert.throws(() => keepOnOf("x", ["legal"], GROUPS), /must map a group/u);
  });

  it("keeps a key it names and every language of a group it names, and nothing else", () => {
    assert.equal(isKeptOn("technical (en)", ["technical (en)"]), true);
    assert.equal(isKeptOn("technical (ja)", ["technical"]), true);
    assert.equal(isKeptOn("technical (ja)", ["technical (en)"]), false);
    assert.equal(isKeptOn("technical", ["technical (en)"]), false);
    assert.equal(isKeptOn("legal (en)", []), false);
  });

  it("keeps the measurement from writing the off it names", () => {
    const technical: RuleMeasure = { groups: { technical: share(17, 49) }, languages: { ja: { technical: share(1, 22) }, en: { technical: share(16, 27) } } };
    assert.deepEqual(standingOf(RULE, technical, NONE), { kind: "normal", off: ["technical (en)"] });
    assert.deepEqual(standingOf(RULE, technical, NONE, [], ["technical (en)"]), { kind: "info", off: [] });
  });

  it("reads the committed keep_on of every rule file", () => {
    assert.deepEqual(keepOn(genreDataOf(readGenresText()), "max-sentence-length"), ["technical (en)"]);
  });
});

describe("languageShares", () => {
  const run = (language: string, fired: boolean, rule = "r") => ({ group: "legal", language, ran: new Set([rule]), fired: new Set(fired ? [rule] : []) });

  it("splits a rule that ran in two languages, and leaves out one that ran in one", () => {
    const runs = [run("ja", true), run("ja", false), run("en", false), run("ja", true, "only-ja")];
    assert.deepEqual(languageShares(runs), { r: { en: { legal: share(0, 1) }, ja: { legal: share(1, 2) } } });
    assert.deepEqual(languageShares([]), {});
  });
});

describe("the off_for lines --apply writes", () => {
  const RULE_FILE = "id: x\nuse_for: [legal]\noff_for:\n  blog: by hand\n";

  it("writes and reads back an off for one language", () => {
    const written = withMeasuredOffs(RULE_FILE, ["legal (ja)"]);
    assert.equal(written, `id: x\nuse_for: [legal]\noff_for:\n  blog: by hand\n  legal (ja): ${MEASURED}\n`);
    assert.deepEqual(measuredOffsOf("x", written), [{ group: "legal (ja)", rule: "x" }]);
    assert.equal(withMeasuredOffs(written, []), RULE_FILE);
  });
});

const maxTenIn = (adapter: LanguageAdapter, source: string, genre: string): string[] =>
  runRules(buildDocument("a.md", source, adapter), loadRules(adapter.id), {}, false, genre)
    .findings.filter((finding) => finding.rule === "max-ten")
    .map((finding) => finding.rule);

describe("max-ten in a legal document, as the rule file places it", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
    await en.prepare?.({ pos: true });
  });

  it("gives no finding on a Japanese contract, and still reports the sentence in a Japanese report", () => {
    const source = "担当者が、会議室で、新人に、資料を、配布し、内容を、丁寧に、説明しました。\n";
    assert.deepEqual(maxTenIn(ja, source, "legal/contract"), []);
    assert.deepEqual(maxTenIn(ja, source, "business/report"), ["max-ten"]);
  });

  it("still reports an English contract", () => {
    const source =
      "When the train stopped, after a long delay, the guard, who had been waiting, stepped out, looked around, and, seeing nobody, waved us on.\n";
    assert.deepEqual(maxTenIn(en, source, "legal/contract"), ["max-ten"]);
  });
});
