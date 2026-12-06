// `yarn accuracy --corpus <dir>`: runs isamu/chaff-corpus's runner over this checkout's chaff (`yarn build` first) and
// writes the site's accuracy page numbers to site/src/data/accuracy.json, with the commits of both checkouts.
//   --corpus <dir>     the chaff-corpus checkout (its `yarn install` done)
//   --report <file>    read a report the runner printed before (`node scripts/run.ts --chaff <lab>/text --jobs 3 > <file>`)
//                      instead of running it again
//   --jobs <n>         how many documents the runner runs at once (default 3)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { accuracyOf } from "../site/src/lib/accuracy.ts";

const ROOT = join(import.meta.dirname, "..");
const OUT = join(ROOT, "site", "src", "data", "accuracy.json");
const DEFAULT_JOBS = "3";
const REPORT_MAX_BYTES = 256 * 1024 * 1024;

const argValue = (name: string): string | undefined => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};

// A worktree's .git is a file naming its own git dir, whose refs live in the main checkout's (commondir).
const gitDirOf = (checkout: string): string => {
  const dotGit = join(checkout, ".git");
  if (statSync(dotGit).isDirectory()) return dotGit;
  const pointer = /^gitdir: (.+)$/u.exec(readFileSync(dotGit, "utf8").trim())?.[1];
  if (pointer === undefined) throw new Error(`accuracy: ${dotGit} names no git dir`);
  return resolve(checkout, pointer);
};

const commonDirOf = (gitDir: string): string => {
  const pointer = join(gitDir, "commondir");
  return existsSync(pointer) ? resolve(gitDir, readFileSync(pointer, "utf8").trim()) : gitDir;
};

const packedRef = (commonDir: string, ref: string): string | undefined => {
  const packed = join(commonDir, "packed-refs");
  if (!existsSync(packed)) return undefined;
  const line = readFileSync(packed, "utf8")
    .split("\n")
    .find((entry) => entry.endsWith(` ${ref}`));
  return line?.split(" ")[0];
};

/** The commit a checkout is at, read from its git files (a detached HEAD, a loose ref or packed-refs). */
const commitOf = (checkout: string): string => {
  const gitDir = gitDirOf(checkout);
  const head = readFileSync(join(gitDir, "HEAD"), "utf8").trim();
  const ref = /^ref: (.+)$/u.exec(head)?.[1];
  if (ref === undefined) return head;
  const commonDir = commonDirOf(gitDir);
  const loose = [join(gitDir, ref), join(commonDir, ref)].find((path) => existsSync(path));
  const commit = loose === undefined ? packedRef(commonDir, ref) : readFileSync(loose, "utf8").trim();
  if (commit === undefined) throw new Error(`accuracy: cannot read the commit of ${ref} in ${checkout}`);
  return commit;
};

// The runner exits 1 when a correct finding is lost; its report is still the measurement, so only a missing report fails.
const runCorpus = (corpus: string, jobs: string): string => {
  const run = spawnSync(process.execPath, ["scripts/run.ts", "--chaff", ROOT, "--jobs", jobs], {
    cwd: corpus,
    encoding: "utf8",
    maxBuffer: REPORT_MAX_BYTES,
    stdio: ["ignore", "pipe", "inherit"],
  });
  if (run.stdout === "") throw new Error(`accuracy: the runner in ${corpus} printed no report (exit ${String(run.status)})`);
  return run.stdout;
};

const corpus = argValue("--corpus");
if (corpus === undefined) throw new Error("usage: yarn accuracy --corpus <chaff-corpus checkout> [--report <file>] [--jobs <n>]");
const jobs = argValue("--jobs") ?? DEFAULT_JOBS;
const reportFile = argValue("--report");
const report = reportFile === undefined ? runCorpus(resolve(corpus), jobs) : readFileSync(resolve(reportFile), "utf8");
const accuracy = accuracyOf(report, {
  command: `node scripts/run.ts --chaff <lab>/text --jobs ${jobs}`,
  labCommit: commitOf(join(ROOT, "..")),
  corpusCommit: commitOf(resolve(corpus)),
  measured: new Date().toISOString().slice(0, "YYYY-MM-DD".length),
});
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(accuracy, null, 2)}\n`);
console.log(`accuracy: ${String(accuracy.documents)} documents, chaffjs ${accuracy.chaffjs} → ${OUT}`);
