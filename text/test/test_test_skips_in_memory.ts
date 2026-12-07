import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { IN_MEMORY_LEFT_OUT_ON, leftOutFiles, parseSkipTable, skippedFiles, touchesTheSystem } from "../scripts/test-skips.ts";

const TEXT = join(import.meta.dirname, "..");
const TABLE = parseSkipTable(readFileSync(join(TEXT, "scripts", "test-skips.json"), "utf8"));
const TEST_FILES = readdirSync(import.meta.dirname)
  .filter((name) => name.startsWith("test_") && name.endsWith(".ts"))
  .map((name) => `test/${name}`);
const sourceOf = (file: string): string => readFileSync(join(TEXT, file), "utf8");

const IN_MEMORY_SOURCES = [
  'import { firedRules } from "./rule-run.ts";\nimport { jaAdapter } from "../packages/lang-ja/src/index.ts";',
  'import { buildDocument } from "../packages/chaff/src/document.ts";\nconst doc = buildDocument("t.md", "本文", adapter);',
  "",
  "// a comment about paths in general\nconst text = 'path';",
];

const SYSTEM_SOURCES = [
  'import { readFileSync } from "node:fs";',
  'import { join } from "node:path";',
  'import { tmpdir } from "node:os";',
  'import { spawnSync } from "node:child_process";',
  'import { pathToFileURL } from "node:url";',
  'import { registerHooks } from "node:module";',
  'import { readFile } from "node:fs/promises";',
  'import { runCli } from "./cli-run.ts";',
  'import { loadBrowser } from "./browser-hooks.ts";',
  'import { jsonl } from "./grade-run.ts";',
  'import { corpusDocs } from "../scripts/corpus-docs.ts";',
  'import { census } from "./stability-census.ts";',
  'import { runAllExamples } from "../scripts/rule-examples.ts";',
  'import { differingInChildren } from "../scripts/guide-screens.ts";',
  "if (process.platform === 'win32') {}",
  "const here = process.cwd();",
  "process.env.LANG = 'C';",
  "const ROOT = import.meta.dirname;",
  "spawn(process.execPath, ['packages/chaff/bin/chaff.js']);",
];

describe("touchesTheSystem", () => {
  it("ファイル、パス、OS、process、コマンドライン、それらを使う補助を名指すソースは、システムに触れる", () => {
    SYSTEM_SOURCES.forEach((source) => assert.ok(touchesTheSystem(source), source));
  });

  it("文字列から文書を作って rule を回すだけのソースは、触れない", () => {
    IN_MEMORY_SOURCES.forEach((source) => assert.ok(!touchesTheSystem(source), source));
  });
});

describe("leftOutFiles", () => {
  const files = ["test/test_mem.ts", "test/test_fs.ts", "test/test_listed.ts"];
  const sources: Readonly<Record<string, string>> = {
    "test/test_mem.ts": IN_MEMORY_SOURCES[0] ?? "",
    "test/test_fs.ts": SYSTEM_SOURCES[0] ?? "",
    "test/test_listed.ts": SYSTEM_SOURCES[1] ?? "",
  };
  const table = parseSkipTable('{"win32": {"test/test_listed.ts": "checked the same on ubuntu"}}');
  const read = (file: string): string => sources[file] ?? "";

  it("Windows の pull-request の実行は、表に挙げたファイルとメモリの中だけで走るファイルを除き、システムに触れるファイルは走らせる", () => {
    assert.deepEqual(
      leftOutFiles(table, "win32", "pr", files, read).toSorted((left, right) => left.localeCompare(right, "en")),
      ["test/test_listed.ts", "test/test_mem.ts"],
    );
  });

  it("ほかの OS の pull-request の実行と、どの OS の full の実行は、メモリの中だけで走るファイルも除かない", () => {
    assert.deepEqual(IN_MEMORY_LEFT_OUT_ON, ["win32"]);
    ["linux", "darwin"].forEach((platform) => assert.deepEqual(leftOutFiles(table, platform, "pr", files, read), [], platform));
    ["win32", "linux", "darwin"].forEach((platform) => assert.deepEqual(leftOutFiles(table, platform, "full", files, read), [], platform));
  });

  it("実際の試験ファイルで、Windows の pull-request の実行にもシステムに触れるファイルが残り、ubuntu は表に挙げたファイルだけを除く", () => {
    const windows = leftOutFiles(TABLE, "win32", "pr", TEST_FILES, sourceOf);
    assert.ok(windows.length < TEST_FILES.length);
    assert.ok(TEST_FILES.some((file) => !windows.includes(file) && touchesTheSystem(sourceOf(file))));
    const ubuntu = skippedFiles(TABLE, "linux", "pr");
    assert.deepEqual(leftOutFiles(TABLE, "linux", "pr", TEST_FILES, sourceOf), ubuntu);
    ubuntu.forEach((file) => assert.ok(TEST_FILES.includes(file), file));
  });
});
