// Which test files a pull-request run leaves out on one platform (scripts/test-skips.json, and on Windows every file that
// runs in memory), so the Windows parts stay short. The daily full run (chaff-windows-daily.yml) leaves nothing out.
import { partFiles, type TestTimes } from "./test-parts.ts";

/** "pr" leaves out the files listed for the platform; "full" runs every file. */
export type TestRun = "pr" | "full";

/** Per platform (process.platform), each left-out file's path from text/ and the reason it can wait for the full run. */
export type SkipTable = Readonly<Record<string, Readonly<Record<string, string>>>>;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const isReasons = (value: unknown): value is Record<string, string> =>
  isRecord(value) && Object.values(value).every((reason) => typeof reason === "string" && reason.trim() !== "");

/** The table read from JSON; a malformed table stops the run, since leaving files out by mistake would go unseen. */
export const parseSkipTable = (json: string): SkipTable => {
  const parsed: unknown = JSON.parse(json);
  if (!isRecord(parsed)) throw new Error("test skips: the table maps a platform to its left-out files");
  Object.entries(parsed).forEach(([platform, reasons]) => {
    if (!isReasons(reasons)) throw new Error(`test skips: ${platform} must map each file to a non-empty reason`);
  });
  return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, Record<string, string>] => isReasons(entry[1])));
};

/** Platforms whose pull-request run also leaves out every test file that runs in memory (see touchesTheSystem). */
export const IN_MEMORY_LEFT_OUT_ON: readonly string[] = ["win32"];

// node's system modules, the process, the command line and child processes, and the test helpers that run the command
// line, resolve modules or read and write files the way a user's run does.
const SYSTEM_MARKERS: readonly string[] = [
  ...["fs", "path", "os", "child_process", "url", "process", "module"].map((name) => `node:${name}`),
  ...["platform", "cwd", "chdir", "env", "argv", "exit", "stdout", "stderr"].map((name) => `process.${name}`),
  ...["dirname", "filename", "url"].map((name) => `import.meta.${name}`),
  "tmpdir",
  "homedir",
  "spawn",
  "execSync",
  "execFileSync",
  "bin/",
  "cli-run",
  "runCli",
  "in-children",
  "rule-examples",
  "guide-screens",
  "browser-hooks",
  "grade-run",
  "corpus-docs",
  "stability-census",
  "stability-outputs",
];

/**
 * Whether a test file's own source names files, paths, the OS, the process, the command line or a helper that uses them.
 * A file that names none of them builds documents from strings and runs rules in memory, which gives the same result on
 * every OS (the repository checks text out with LF everywhere, .gitattributes).
 */
export const touchesTheSystem = (source: string): boolean => SYSTEM_MARKERS.some((marker) => source.includes(marker));

/** The files this run leaves out: the platform's list on a pull-request run, none on a full run. */
export const skippedFiles = (table: SkipTable, platform: string, run: TestRun): string[] => (run === "pr" ? Object.keys(table[platform] ?? {}) : []);

/**
 * The files a run leaves out on a platform: its listed files on a pull-request run, plus, where IN_MEMORY_LEFT_OUT_ON names
 * the platform, every file that does not touch the system. A full run leaves out nothing.
 */
export const leftOutFiles = (table: SkipTable, platform: string, run: TestRun, files: readonly string[], sourceOf: (file: string) => string): string[] => {
  const listed = skippedFiles(table, platform, run);
  if (run !== "pr" || !IN_MEMORY_LEFT_OUT_ON.includes(platform)) return listed;
  return [...new Set([...listed, ...files.filter((file) => !touchesTheSystem(sourceOf(file)))])];
};

/** Part `part` of `parts` over the files not left out. */
export const runFiles = (files: readonly string[], part: number, parts: number, times: TestTimes, skipped: readonly string[]): string[] =>
  partFiles(
    files.filter((file) => !skipped.includes(file)),
    part,
    parts,
    times,
  );

const RUN_FLAG = "--run";

/** The run named by `--run pr|full` and the arguments left for node; with no --run, the run is full. */
export const parseRun = (args: readonly string[]): { run: TestRun; rest: string[] } => {
  const at = args.indexOf(RUN_FLAG);
  if (at === -1) return { run: "full", rest: [...args] };
  const value = args[at + 1];
  if (value !== "pr" && value !== "full") throw new Error(`test skips: --run takes pr or full (got ${value ?? "nothing"})`);
  return { run: value, rest: args.filter((_, index) => index !== at && index !== at + 1) };
};
