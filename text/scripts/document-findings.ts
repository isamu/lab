// Whole-document chaff runs for yarn corpus, yarn bench:ai and yarn planted, one job per document, so scripts/in-children.ts can spread
// them over the cores. The results come back in the jobs' order, so the reports read as one process would print them.
import { readFileSync, statSync } from "node:fs";
import { allFindings, genreFindings, structureFindings, type CorpusFinding } from "./corpus-findings.ts";
import { mapInChildren } from "./in-children.ts";
import { weightedPieces } from "./pieces.ts";
import { testWidth } from "./test-width.ts";

/**
 * One document: `file` on disk, read by chaff as `readAs` (its name picks Markdown or text). "structure" runs the
 * structure rules as on a statute; "all" runs every rule of the genre, as if --experimental; "genre" runs it as
 * `chaff --genre <genre>` would, under the house style when one is named.
 */
export type DocumentRun = {
  readonly rules: "structure" | "all" | "genre";
  readonly file: string;
  readonly readAs: string;
  readonly language: string;
  readonly genre: string;
  readonly style?: string | undefined;
};

const RULE_SETS: readonly string[] = ["structure", "all", "genre"];

const readSource = (file: string): string => {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    throw new Error(`document findings: cannot read ${file}`, { cause: error });
  }
};

const findingsOf = async (run: DocumentRun): Promise<CorpusFinding[]> => {
  const source = readSource(run.file);
  if (run.rules === "structure") return structureFindings(run.readAs, source, run.language);
  if (run.rules === "genre") return genreFindings(run.readAs, source, run.language, run.genre, run.style);
  return allFindings(run.readAs, source, run.language, run.genre);
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);

const isDocumentRun = (value: unknown): value is DocumentRun =>
  isRecord(value) &&
  typeof value["rules"] === "string" &&
  RULE_SETS.includes(value["rules"]) &&
  ["file", "readAs", "language", "genre"].every((key) => typeof value[key] === "string") &&
  (value["style"] === undefined || typeof value["style"] === "string");

/** The runs one after another in this process; scripts/in-children.ts calls it in each worker. */
export const documentFindingsHere = async (runs: unknown): Promise<CorpusFinding[][]> => {
  if (!Array.isArray(runs) || !runs.every(isDocumentRun)) throw new Error("document findings: documentFindingsHere takes a list of document runs");
  return runs.reduce<Promise<CorpusFinding[][]>>(async (done, run) => [...(await done), await findingsOf(run)], Promise.resolve([]));
};

const isFindingList = (value: unknown): value is CorpusFinding[] =>
  Array.isArray(value) && value.every((finding) => isRecord(finding) && typeof finding["rule"] === "string" && typeof finding["line"] === "number");

/** A document's size on disk, standing in for how long chaff takes over it; an unreadable file is left for the worker to name. */
const sizeOf = (run: DocumentRun): number => {
  try {
    return statSync(run.file).size;
  } catch {
    return 0;
  }
};

type IndexedRun = { readonly at: number; readonly run: DocumentRun };

type IndexedFindings = { readonly at: number; readonly findings: CorpusFinding[] };

/** One process over a hand of runs, one after another. */
const handFindings = async (hand: readonly IndexedRun[]): Promise<IndexedFindings[]> => {
  const found = await mapInChildren(
    import.meta.url,
    "documentFindingsHere",
    hand.map(({ run }) => run),
    1,
  );
  if (!found.every(isFindingList)) throw new Error("document findings: a worker returned something other than findings");
  return found.map((findings, inHand) => ({ at: hand[inHand]?.at ?? -1, findings }));
};

/**
 * Every run's findings, side by side in several processes, in the runs' order. The runs are split by size rather than
 * dealt in turn, so the few large documents do not land in one process.
 */
export const documentFindings = async (runs: readonly DocumentRun[]): Promise<CorpusFinding[][]> => {
  if (runs.length === 0) return [];
  const hands = weightedPieces(
    runs.map((run, at) => ({ at, run })),
    ({ run }) => sizeOf(run),
    Math.min(testWidth(), runs.length),
  );
  const found = (await Promise.all(hands.map(handFindings))).flat().toSorted((left, right) => left.at - right.at);
  if (found.length !== runs.length || found.some(({ at }, index) => at !== index)) throw new Error("document findings: a run's findings went missing");
  return found.map(({ findings }) => findings);
};
