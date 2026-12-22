import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { unlistedPlaceholders } from "../packages/chaff/src/placeholder-terms.ts";

// undefined-term: a placeholder in a pattern that the document's table of placeholders does not list. Every example is self-written.

const TABLE = ["| Item | Meaning |", "| --- | --- |", "| `{env}` | the stage |", "| `{app}` | the app's name |", "| `{usage}` | what it is for |", ""];

const termsOf = (lines: readonly string[]): string[] => unlistedPlaceholders([...TABLE, ...lines].join("\n")).map((use) => use.term);

before(async () => {
  await ja.prepare?.({ pos: true });
  await en.prepare?.({ pos: true });
});

describe("undefined-term: a placeholder the table does not list", () => {
  it("reports a shortened form of a listed placeholder, and one used twice that the table leaves out", () => {
    assert.deepEqual(termsOf(["```", "{env}-{app}-{use}", "{env}-{app}-{cloud_service}", "```", "Write `{env}-{app}-{cloud_service}-logs` for logs."]), [
      "{use}",
      "{cloud_service}",
    ]);
    assert.deepEqual(termsOf(["Name it `{env}-{app}-{service}` or `{env}-{app}-{cloud_service}`."]), ["{service}"]);
  });

  it("does not report a listed placeholder, one written once, one a sentence explains, or a document with no table of them", () => {
    assert.deepEqual(termsOf(["`{env}-{app}-{usage}`", "`{env}-{app}-{yyyy}{mm}`", "Put the version in `{runtime}`.", "`{env}-{runtime}`"]), []);
    assert.deepEqual(unlistedPlaceholders("Use `{env}-{use}` and `{env}-{use}-logs`."), []);
    assert.deepEqual(termsOf(["Template `${name}` and `{{name}}` and {{name}} are other syntaxes; so is ${name}."]), []);
    assert.deepEqual(unlistedPlaceholders(""), []);
  });

  it("gives the finding through the rule, in both languages", () => {
    const source = ["# 命名規約", "", ...TABLE, "```", "{env}-{app}-{use}", "```", ""].join("\n");
    assert.deepEqual(namedRuleRun("undefined-term", source, ja, "a.md", "technical/spec").findings, [
      "「{use}」はプレースホルダーの形ですが、要素の一覧に載っていません",
    ]);
    assert.deepEqual(namedRuleRun("undefined-term", source, en, "a.md", "technical/spec").findings, [
      '"{use}" is written as a placeholder, but the table of placeholders does not list it',
    ]);
  });
});
