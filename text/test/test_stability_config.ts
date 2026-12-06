import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { byPathOf, configOf, type Config } from "../packages/chaff/src/config/load.ts";
import type { PathRule } from "../packages/chaff/src/config/by-path.ts";
import { readSuppressions } from "../packages/chaff/src/stet.ts";
import { isRecord, isStringList, promised } from "./stability-census.ts";

// docs/stability.md: the chaff.yaml keys and the stet comments are promised until 2.0. Each promised key must still be
// read: written in chaff.yaml, it changes the settings. Each promised stet form must still read as it did.

type Reader = { readonly value: unknown; readonly read: (config: Config) => unknown };

/** For each key, a value to write and where the settings carry it. A promised key with no reader here fails the census. */
const READERS: Readonly<Record<string, Reader>> = {
  genre: { value: "blog/tech", read: (config) => config.genre },
  language: { value: "en", read: (config) => config.language },
  profile: { value: "statute", read: (config) => config.profile },
  style: { value: "plain", read: (config) => config.style },
  rules: { value: { "impossible-date": "strict", "max-sentence-length": 80 }, read: (config) => [config.rules, config.limits] },
  options: { value: { "requirement-modal": { shall: "allow" } }, read: (config) => config.options },
  experimental: { value: true, read: (config) => config.experimental },
  by_path: { value: [{ files: "notes/*.md", genre: "business/meeting-notes" }], read: (config) => config.byPath },
  include: { value: ["*.yaml"], read: (config) => config.include },
  exclude: { value: ["drafts/**"], read: (config) => config.exclude },
  jargon: { value: ["kickoff"], read: (config) => config.jargon },
  names: { value: ["Acme"], read: (config) => config.names },
  terms: { value: ["GitHub"], read: (config) => config.terms },
  consistent: { value: [["customer", "client"]], read: (config) => config.consistent },
  prefer: { value: { "e-mail": "email" }, read: (config) => config.prefer },
  required_sections: { value: ["Scope"], read: (config) => config.requiredSections },
  allow: { value: [{ text: "Acme", reason: "our name" }], read: (config) => config.allow },
  custom_rules: { value: [{ id: "no-foo" }], read: (config) => config.customRules },
  guide: { value: "off", read: (config) => config.guide },
  grade: { value: { pass: {} }, read: (config) => config.grade },
  fix_plan: { value: { depth: "light" }, read: (config) => config.fixPlan },
  plugins: { value: ["chaff-plugin-example"], read: (config) => config.plugins },
  ai_backend: { value: "openai", read: (config) => config.aiBackend },
  ai_model: { value: "a-model", read: (config) => config.aiModel },
  confidence_threshold: { value: 0.5, read: (config) => config.confidenceThreshold },
};

/** For each key of a by_path entry, a value to write beside files, and where the entry carries it. */
const ENTRY_READERS: Readonly<Record<string, { readonly value: unknown; readonly read: (entry: PathRule | undefined) => unknown }>> = {
  files: { value: "notes/*.md", read: (entry) => entry?.files },
  genre: { value: "business/meeting-notes", read: (entry) => entry?.genre },
  language: { value: "en", read: (entry) => entry?.language },
  profile: { value: "statute", read: (entry) => entry?.profile },
  rules: { value: { "impossible-date": "off" }, read: (entry) => entry?.rules },
  options: { value: { "requirement-modal": { shall: "allow" } }, read: (entry) => entry?.options },
};

const PATH = "/project/chaff.yaml";

const configPromise = (): { readonly keys: string[]; readonly byPath: string[] } => {
  const raw = promised("config.json");
  if (!isRecord(raw) || !isStringList(raw["keys"]) || !isStringList(raw["by_path"]))
    throw new Error("test/fixtures/stability/config.json: keys and by_path are lists");
  return { keys: raw["keys"], byPath: raw["by_path"] };
};

const PROMISE = configPromise();

/** The keys that, written alone in chaff.yaml, leave the settings as they are with nothing written. */
const unreadKeys = (keys: readonly string[], readers: Readonly<Record<string, Reader>>): string[] =>
  keys.filter((key) => {
    const reader = readers[key];
    if (reader === undefined) return true;
    return JSON.stringify(reader.read(configOf({ [key]: reader.value }, PATH))) === JSON.stringify(reader.read(configOf({}, PATH)));
  });

/** The by_path keys that, written in an entry, are not carried by it. files is read against an entry without it. */
const unreadEntryKeys = (keys: readonly string[]): string[] =>
  keys.filter((key) => {
    const reader = ENTRY_READERS[key];
    if (reader === undefined) return true;
    const bare = key === "files" ? {} : { files: "notes/*.md" };
    return JSON.stringify(reader.read(byPathOf([{ ...bare, [key]: reader.value }]).rules[0])) === JSON.stringify(reader.read(byPathOf([bare]).rules[0]));
  });

describe("the promised chaff.yaml keys (docs/stability.md)", () => {
  it("every promised top-level key is read", () => {
    assert.deepEqual(unreadKeys(PROMISE.keys, READERS), []);
  });

  it("every promised key of a by_path entry is read", () => {
    assert.deepEqual(unreadEntryKeys(PROMISE.byPath), []);
  });

  it("the census names a key chaff stopped reading", () => {
    const renamed = { ...READERS, jargon: { value: ["kickoff"], read: (config: Config) => config.names } };
    assert.deepEqual(unreadKeys(["genre", "jargon"], renamed), ["jargon"]);
    assert.deepEqual(unreadKeys(["no_such_key"], READERS), ["no_such_key"]);
  });
});

type StetForm = { readonly comment: string; readonly scope: string; readonly rules: string[]; readonly reason?: string; readonly matching?: unknown };

const isStetForm = (value: unknown): value is StetForm =>
  isRecord(value) && typeof value["comment"] === "string" && typeof value["scope"] === "string" && isStringList(value["rules"]);

const stetForms = (): StetForm[] => {
  const raw = promised("stet.json");
  const forms: unknown = isRecord(raw) ? raw["forms"] : undefined;
  if (!Array.isArray(forms) || !forms.every(isStetForm)) throw new Error("test/fixtures/stability/stet.json: forms is a list of comment, scope and rules");
  return forms;
};

describe("the promised stet comments (docs/stability.md)", () => {
  stetForms().forEach((form) => {
    it(form.comment.split("\n")[0] ?? form.comment, () => {
      const parsed = readSuppressions(`# Title\n\n${form.comment}\n\nA paragraph.\n`);
      assert.deepEqual(parsed.problems, []);
      const [read] = parsed.suppressions;
      assert.deepEqual(
        { scope: read?.scope, rules: read?.rules, reason: read?.reason, matching: read?.matching },
        { scope: form.scope, rules: form.rules, reason: form.reason, matching: form.matching ?? {} },
      );
    });
  });
});
