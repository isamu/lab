// Which open chaff-corpus entries chaff on lab's main already settles, read from the corpus's own run of it
// (`node scripts/run.ts --chaff <lab text/> --json <file>` in isamu/chaff-corpus): a false positive it no longer gives, a
// miss it now finds. The corpus records them only when it follows a release, so until then they are left out of the
// issues. Pure; corpus-cases.ts reads the files.
import type { OpenEntry } from "./corpus-cases-plan.ts";

/**
 * An open entry the run on main settles, as the corpus's run reports it. `text` is the false positive's text or the
 * miss's `what`; a false positive known by its hash carries `sha256`. A document that may not be redistributed reports
 * neither for most outcomes, and then rule and line decide, as they do for a miss in the corpus's own matching.
 */
export type SettledEntry = {
  readonly id: string;
  readonly verdict: OpenEntry["verdict"];
  readonly rule: string;
  readonly line: number;
  readonly text?: string;
  readonly sha256?: string;
};

const SETTLING_OUTCOMES: Readonly<Record<string, OpenEntry["verdict"]>> = { "false-positive-gone": "false-positive", "missed-found": "missed" };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const optionalText = (outcome: Readonly<Record<string, unknown>>, key: "text" | "sha256"): { text?: string } | { sha256?: string } =>
  typeof outcome[key] === "string" ? { [key]: outcome[key] } : {};

const settledOfOutcome = (id: string, outcome: unknown): SettledEntry[] => {
  if (!isRecord(outcome) || typeof outcome["kind"] !== "string") return [];
  const verdict = SETTLING_OUTCOMES[outcome["kind"]];
  if (verdict === undefined || typeof outcome["rule"] !== "string" || !Number.isInteger(outcome["line"])) return [];
  return [{ id, verdict, rule: outcome["rule"], line: Number(outcome["line"]), ...optionalText(outcome, "text"), ...optionalText(outcome, "sha256") }];
};

const settledOfResult = (result: unknown): SettledEntry[] | undefined => {
  if (!isRecord(result) || typeof result["id"] !== "string" || !Array.isArray(result["outcomes"])) return undefined;
  const id = result["id"];
  return result["outcomes"].flatMap((outcome: unknown) => settledOfOutcome(id, outcome));
};

/** The entries one run file (or one shard of it) settles, or why it is not such a file. */
export const settledOfRun = (run: unknown): { readonly settled: readonly SettledEntry[] } | { readonly problem: string } => {
  if (!isRecord(run) || typeof run["chaffVersion"] !== "string" || !Array.isArray(run["results"]))
    return { problem: "not the --json output of chaff-corpus's scripts/run.ts" };
  const perResult = run["results"].map(settledOfResult);
  if (perResult.some((settled) => settled === undefined)) return { problem: "a result has no id or no outcomes" };
  return { settled: perResult.flatMap((settled) => settled ?? []) };
};

/** The corpus's matching: rule and line, then the text (or its hash) where the run reports one for that verdict. */
const settles = (settled: SettledEntry, entry: OpenEntry): boolean => {
  if (settled.verdict !== entry.verdict || settled.rule !== entry.rule || settled.line !== entry.line) return false;
  if (settled.sha256 !== undefined && entry.verdict === "false-positive") return "sha256" in entry && entry.sha256 === settled.sha256;
  if (settled.text !== undefined) return "text" in entry && entry.text === settled.text;
  return true;
};

export type SettledSplit = { readonly open: readonly OpenEntry[]; readonly settled: readonly OpenEntry[] };

/** One document's open entries split into those main still gets wrong and those it settles; each settled entry answers one. */
export const splitSettled = (entries: readonly OpenEntry[], settledEntries: readonly SettledEntry[]): SettledSplit => {
  const used = settledEntries.map(() => false);
  const claims = entries.map((entry) => {
    const index = settledEntries.findIndex((settled, at) => !used[at] && settles(settled, entry));
    if (index >= 0) used[index] = true;
    return index >= 0;
  });
  return { open: entries.filter((_, at) => !claims[at]), settled: entries.filter((_, at) => claims[at]) };
};
