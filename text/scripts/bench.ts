// Seeded-mistake benchmark. Plants one mistake at a time in the self-written samples of test/fixtures/bench/<lang>/,
// runs every rule (as with --experimental) for the sample's genre, and counts which planted mistakes chaff finds.
// A mistake is planted only where its rule runs: in the rule's languages, a genre in its use_for, and not off in the genre's
// preset. The team's words (jargon, required_sections) are passed as chaff.yaml would pass them.
// The corpus measures false positives; this measures misses. The summary is compared with
// test/fixtures/bench/expected/ (scripts/bench-expected.ts), and --update rewrites it. A rule that test/fixtures/bench/plants/ says is
// planted, but that this run planted in no sample of one of its languages, fails the run even with --update.
import { join } from "node:path";
import { MUTATIONS } from "./bench-mutations.ts";
import { cleanLine, falseAlarms, formatTable, outcomeLine, ruleTable, summaryChanges } from "./bench-score.ts";
import { BENCH } from "./bench-samples.ts";
import { benchJobs, benchUnits, isBenchJobResult, LANGUAGES, runBenchJobsHere } from "./bench-measure.ts";
import { mapInChildren } from "./in-children.ts";
import { planProblems, unplanted } from "./bench-coverage.ts";
import { loadPlan } from "./bench-plants.ts";
import { joinBenchSummary, splitBenchSummary } from "./bench-expected.ts";
import { readExpectedDir, writeExpectedDir } from "./expected-dir.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";

const EXPECTED = join(BENCH, "expected");
const PLAN = loadPlan();
const verbose = process.argv.includes("--verbose");
const update = process.argv.includes("--update");

const measured: ReadonlySet<string> = new Set(MUTATIONS.map((mutation) => mutation.rule));

/** The jobs spread over the cores; with --verbose they run here instead, so what they print reaches the terminal. */
const jobs = benchJobs();
const jobResults = verbose ? await runBenchJobsHere(jobs) : await mapInChildren(import.meta.resolve("./bench-measure.ts"), "runBenchJobsHere", jobs);
if (!jobResults.every(isBenchJobResult)) throw new Error("bench: a worker returned something other than bench results");

const results = benchUnits().map((unit) => {
  const own = jobResults.filter((_, index) => jobs[index]?.unit.name === unit.name);
  const clean = own.flatMap((result) => result.clean);
  return { outcomes: own.flatMap((result) => result.outcomes), clean, cleanLine: cleanLine(unit.name, clean, measured) };
});
const outcomes = results.flatMap((result) => result.outcomes);
const alarms = falseAlarms(
  results.flatMap((result) => result.clean),
  measured,
);
const table = formatTable(ruleTable(measured, outcomes, alarms));
table.forEach((line) => console.log(line));

const misses = outcomes.filter((outcome) => !outcome.found);
if (misses.length > 0) console.log("\nMissed:");
misses.forEach((outcome) => console.log(`  ${outcomeLine(outcome)}`));

const ruleIds = [...new Set(LANGUAGES.flatMap((language) => loadRules(language).map((rule) => rule.id)))];
const coverage = [...planProblems(PLAN, ruleIds, MUTATIONS), ...unplanted(PLAN, outcomes)];
if (coverage.length > 0) {
  console.log("\nPlants missing (test/fixtures/bench/plants/):");
  coverage.forEach((problem) => console.log(`  ${problem}`));
  process.exitCode = 1;
}

const actual = [...table, ...results.map((result) => result.cleanLine), ...outcomes.map(outcomeLine)];
const expected = joinBenchSummary(
  readExpectedDir(EXPECTED),
  MUTATIONS.map((mutation) => mutation.id),
);
if (update) writeExpectedDir(EXPECTED, splitBenchSummary(actual, new Map(MUTATIONS.map((mutation) => [mutation.id, mutation.rule]))));
const changes = update ? [] : summaryChanges(expected, actual);
if (changes.length > 0) {
  console.log("\nChanged from test/fixtures/bench/expected.txt (yarn bench --update to accept):");
  changes.forEach((change) => console.log(change));
  process.exitCode = 1;
}
