import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runCli } from "./cli-run.ts";
import { isRecord, isStringList, promised } from "./stability-census.ts";

// docs/stability.md: the exit status is promised until 2.0. 0 when a run passes, 1 when it fails (an error finding, nothing
// to check, settings that cannot be used), and 2 for chaff grade's settings. Each case is in the committed list.

type ExitCase = { readonly case: string; readonly args: string[]; readonly code: number; readonly config?: string; readonly prints?: string };

const isExitCase = (value: unknown): value is ExitCase =>
  isRecord(value) &&
  typeof value["case"] === "string" &&
  isStringList(value["args"]) &&
  typeof value["code"] === "number" &&
  (value["config"] === undefined || typeof value["config"] === "string") &&
  (value["prints"] === undefined || typeof value["prints"] === "string");

const isDocuments = (value: unknown): value is Record<string, string> => isRecord(value) && Object.values(value).every((entry) => typeof entry === "string");

const exitPromise = (): { readonly documents: Record<string, string>; readonly cases: ExitCase[] } => {
  const raw = promised("exit-status.json");
  const cases: unknown = isRecord(raw) ? raw["cases"] : undefined;
  const documents: unknown = isRecord(raw) ? raw["documents"] : undefined;
  if (!isDocuments(documents) || !Array.isArray(cases) || !cases.every(isExitCase))
    throw new Error("test/fixtures/stability/exit-status.json: documents is a map of texts, cases a list of case, args and code");
  return { documents, cases };
};

const PROMISE = exitPromise();

describe("the promised exit status (docs/stability.md)", () => {
  PROMISE.cases.forEach((entry) => {
    it(`${entry.case}: ${entry.code}`, async () => {
      const files = entry.config === undefined ? PROMISE.documents : { ...PROMISE.documents, "chaff.yaml": entry.config };
      const run = await runCli(files, entry.args, "en_US.UTF-8");
      assert.equal(run.code, entry.code, run.both);
      if (entry.prints !== undefined) assert.ok(run.both.includes(entry.prints), run.both);
    });
  });
});
