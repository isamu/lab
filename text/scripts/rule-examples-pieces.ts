// Splitting the rule examples' run into pieces that CI runs in separate jobs, and putting the pieces' outcomes back
// together in the order one whole run writes them.
import type { ExampleOutcome } from "../packages/chaff/src/rule-guide.ts";
import { deal } from "./deal.ts";

/** One example to run: a rule of loadRules("en") and the language of its example. */
export type ExampleJob = { readonly rule: string; readonly language: string };

const keyOf = (job: ExampleJob): string => `${job.rule}\u0000${job.language}`;

/** Piece `piece` (from 1) of `pieces`: the jobs dealt like cards, so each piece gets about as many. */
export const jobsOfPiece = (jobs: readonly ExampleJob[], piece: number, pieces: number): ExampleJob[] => {
  if (!Number.isInteger(pieces) || pieces < 1 || !Number.isInteger(piece) || piece < 1 || piece > pieces)
    throw new Error(`rule-examples: no piece ${piece} of ${pieces} (a piece is 1 to the number of pieces)`);
  return deal(jobs, pieces)[piece - 1] ?? [];
};

/**
 * The pieces' outcomes as one whole run gives them: one per job, in the jobs' order. An outcome for no job, a job
 * with no outcome, or a job with two stops here, since a page would then show an example chaff was not run on.
 */
export const mergedOutcomes = (jobs: readonly ExampleJob[], pieces: readonly (readonly ExampleOutcome[])[]): ExampleOutcome[] => {
  const byKey = new Map<string, ExampleOutcome>();
  pieces.flat().forEach((outcome) => {
    if (byKey.has(keyOf(outcome))) throw new Error(`rule-examples: ${outcome.rule} ${outcome.language} is in two pieces`);
    byKey.set(keyOf(outcome), outcome);
  });
  const missing = jobs.filter((job) => !byKey.has(keyOf(job))).map((job) => `${job.rule} ${job.language}`);
  if (missing.length > 0) throw new Error(`rule-examples: no outcome for ${missing.join(", ")}`);
  if (byKey.size !== jobs.length) throw new Error("rule-examples: the pieces hold outcomes for examples the rule files do not have");
  return jobs.flatMap((job) => byKey.get(keyOf(job)) ?? []);
};
