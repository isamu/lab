// The runs of yarn bench, cut into jobs that scripts/in-children.ts spreads over the cores: each job is one sample's (or
// site's) clean run, or its planted mistakes for a slice of the mutations that apply to it. scripts/bench.ts puts the
// jobs' results back together in the order one process would have produced them.
import { allFindings, type CorpusFinding } from "./corpus-findings.ts";
import { measuredOffOn } from "./rules-measure-files.ts";
import { MUTATIONS } from "./bench-mutations.ts";
import type { Mutation } from "./bench-text.ts";
import { outcomeLine, outcomeOf, type Outcome } from "./bench-score.ts";
import { contextOf, runsOn, samplesOf, teamOf, type Sample } from "./bench-samples.ts";
import { siteFindings, siteOf, type Site } from "./bench-sites.ts";

/** How many mutations one job plants: small enough that the jobs even out over the processes. */
const MUTATIONS_PER_JOB = 8;

export const LANGUAGES: readonly string[] = ["ja", "en"];

const verbose = process.argv.includes("--verbose");

/** A sample or a language's site, as a job names it. */
export type BenchUnit = { readonly name: string; readonly language: string; readonly genre: string; readonly site: boolean };

/** One unit's clean run (no `mutations`), or its planted runs for these indexes into MUTATIONS. */
export type BenchJob = { readonly unit: BenchUnit; readonly mutations?: readonly number[] };

export type BenchJobResult = { readonly outcomes: readonly Outcome[]; readonly clean: readonly CorpusFinding[] };

const findingsOf = async (sample: Sample, source: string): Promise<CorpusFinding[]> =>
  allFindings(sample.path, source, sample.language, sample.genre, teamOf(sample), measuredOffOn(sample.genre));

const plantedOutcome = async (sample: Sample, mutation: Mutation): Promise<Outcome | undefined> => {
  const plant = mutation.plant(sample.source, contextOf(sample));
  if (plant === undefined) return undefined;
  const findings = await findingsOf(sample, plant.source);
  if (verbose)
    findings.filter((finding) => finding.rule === mutation.rule).forEach((finding) => console.log(`    ${String(finding.line)}  ${finding.message}`));
  return outcomeOf(sample.name, mutation.id, { rule: mutation.rule, line: mutation.reportsOn ?? plant.line }, findings);
};

/** One mistake planted in one file of a site, found when its rule reports it in that file. */
const sitePlantedOutcome = async (site: Site, mutation: Mutation): Promise<Outcome | undefined> => {
  const plant = mutation.site?.(site.files);
  if (plant === undefined) return undefined;
  const findings = (await siteFindings(site, plant.files)).get(plant.path) ?? [];
  if (verbose)
    findings
      .filter((finding) => finding.rule === mutation.rule)
      .forEach((finding) => console.log(`    ${plant.path}:${String(finding.line)}  ${finding.message}`));
  return outcomeOf(site.name, mutation.id, { rule: mutation.rule, line: plant.line }, findings);
};

/** Every sample, then every site, in the order the bench reports them. */
export const benchUnits = (): BenchUnit[] => [
  ...LANGUAGES.flatMap((language) => samplesOf(language).map((sample) => ({ name: sample.name, language, genre: sample.genre, site: false }))),
  ...LANGUAGES.flatMap((language) => {
    const site = siteOf(language);
    return site === undefined ? [] : [{ name: site.name, language, genre: site.genre, site: true }];
  }),
];

/** The indexes of the mutations that apply to a unit, in MUTATIONS order. */
const mutationsFor = (unit: BenchUnit): number[] =>
  MUTATIONS.flatMap((mutation, index) => (mutation.languages.includes(unit.language) && runsOn(unit, mutation.rule) ? [index] : []));

const slices = (indexes: readonly number[]): number[][] =>
  Array.from({ length: Math.ceil(indexes.length / MUTATIONS_PER_JOB) }, (_, at) => indexes.slice(at * MUTATIONS_PER_JOB, (at + 1) * MUTATIONS_PER_JOB));

/** Every job of a bench run: per unit, its clean run, then its mutations in slices. */
export const benchJobs = (): BenchJob[] => benchUnits().flatMap((unit) => [{ unit }, ...slices(mutationsFor(unit)).map((mutations) => ({ unit, mutations }))]);

const sampleNamed = (unit: BenchUnit): Sample => {
  const sample = samplesOf(unit.language).find((candidate) => candidate.name === unit.name);
  if (sample === undefined) throw new Error(`bench: no sample ${unit.name}`);
  return sample;
};

const siteOfUnit = (unit: BenchUnit): Site => {
  const site = siteOf(unit.language);
  if (site === undefined) throw new Error(`bench: no site for ${unit.language}`);
  return site;
};

const mutationAt = (index: number): Mutation => {
  const mutation = MUTATIONS[index];
  if (mutation === undefined) throw new Error(`bench: no mutation ${String(index)}`);
  return mutation;
};

/** Plants one mutation in the unit and reads whether its rule found it; the sample or site is read once per job. */
const planterOf = (unit: BenchUnit): ((mutation: Mutation) => Promise<Outcome | undefined>) => {
  if (unit.site) {
    const site = siteOfUnit(unit);
    return (mutation) => sitePlantedOutcome(site, mutation);
  }
  const sample = sampleNamed(unit);
  return (mutation) => plantedOutcome(sample, mutation);
};

/** The outcomes of planting each of these mutations, in order, leaving out the ones that found no place to plant. */
const plantedOutcomes = async (unit: BenchUnit, indexes: readonly number[]): Promise<Outcome[]> => {
  const plantOne = planterOf(unit);
  return indexes.reduce<Promise<Outcome[]>>(async (previous, index) => {
    const outcomes = await previous;
    const outcome = await plantOne(mutationAt(index));
    if (outcome !== undefined && verbose && !unit.site) console.log(outcomeLine(outcome));
    return outcome === undefined ? outcomes : [...outcomes, outcome];
  }, Promise.resolve([]));
};

const cleanFindings = async (unit: BenchUnit): Promise<CorpusFinding[]> => {
  if (unit.site) return [...(await siteFindings(siteOfUnit(unit))).values()].flat();
  const sample = sampleNamed(unit);
  return findingsOf(sample, sample.source);
};

const runJob = async (job: BenchJob): Promise<BenchJobResult> =>
  job.mutations === undefined
    ? { outcomes: [], clean: await cleanFindings(job.unit) }
    : { outcomes: await plantedOutcomes(job.unit, job.mutations), clean: [] };

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);

const isUnit = (value: unknown): value is BenchUnit =>
  isRecord(value) &&
  typeof value["name"] === "string" &&
  typeof value["language"] === "string" &&
  typeof value["genre"] === "string" &&
  typeof value["site"] === "boolean";

const isJob = (value: unknown): value is BenchJob =>
  isRecord(value) &&
  isUnit(value["unit"]) &&
  (value["mutations"] === undefined || (Array.isArray(value["mutations"]) && value["mutations"].every(Number.isInteger)));

/** The jobs run one after another in this process; scripts/in-children.ts calls it in each worker. */
export const runBenchJobsHere = async (jobs: unknown): Promise<BenchJobResult[]> => {
  if (!Array.isArray(jobs) || !jobs.every(isJob)) throw new Error("bench: runBenchJobsHere takes a list of bench jobs");
  return jobs.reduce<Promise<BenchJobResult[]>>(async (done, job) => [...(await done), await runJob(job)], Promise.resolve([]));
};

export const isBenchJobResult = (value: unknown): value is BenchJobResult =>
  isRecord(value) && Array.isArray(value["outcomes"]) && Array.isArray(value["clean"]);
