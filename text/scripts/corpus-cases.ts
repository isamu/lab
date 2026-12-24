// Keeps one lab issue per open chaff-corpus case: reads a checkout of isamu/chaff-corpus and the lab issues labelled
// corpus-case, and writes the plan (corpus-cases-plan.ts) as JSON. It changes nothing itself: the workflow
// chaff-corpus-cases.yml applies the plan with gh. With --main, the entries chaff on lab's main settles are left out:
// <dir> holds the --json files of the corpus's `scripts/run.ts --chaff <lab text/>` (one per shard; --shards says how many).
// A false positive on a rule the document's genre turns off is left out as well (corpus-cases-off.ts).
//   node scripts/corpus-cases.ts --corpus <chaff-corpus checkout> [--issues <gh issue list JSON>] [--plan <out.json>]
//                                [--main <dir> [--shards <n>]] [--judge-list <out.md>]
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parseArgs } from "node:util";
import { parse } from "yaml";
import { judgeListOf, openCaseOf, planIssues, planSummary, type CaseProblem, type CorpusCase, type ExistingIssue } from "./corpus-cases-plan.ts";
import { offRulesOf, withoutOffInGenre } from "./corpus-cases-off.ts";
import { settledOfRun, type SettledEntry } from "./corpus-cases-settled.ts";
import { parseGenres, presetLevelsOf, withRuleOffs, type GenreData } from "../packages/chaff/src/genre-parse.ts";
import { loadRuleOffs } from "../packages/chaff/src/rule-offs.ts";
import { PACKAGE_DIR, readText } from "../packages/chaff/src/package-files.ts";

const TEXT_EXTENSIONS = [".md", ".txt"];

const { values: options } = parseArgs({
  options: {
    corpus: { type: "string" },
    issues: { type: "string" },
    plan: { type: "string" },
    main: { type: "string" },
    shards: { type: "string" },
    "judge-list": { type: "string" },
  },
});

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

/** A document under docs/: its text (or its .yaml when the text is not committed), relative to the corpus root, its genre and language. */
type DocumentPlace = { readonly path: string; readonly genre: string | undefined; readonly language: string | undefined };

/** The genre and language a document's .yaml names. */
const metaOf = (meta: string): Pick<DocumentPlace, "genre" | "language"> => {
  const raw: unknown = parse(readFileSync(meta, "utf8"));
  const field = (key: string): string | undefined => {
    const value: unknown = typeof raw === "object" && raw !== null && key in raw ? Reflect.get(raw, key) : undefined;
    return typeof value === "string" ? value : undefined;
  };
  return { genre: field("genre"), language: field("language") };
};

/** Each document id under docs/, with where it is and its genre. */
const documentPlaces = (corpus: string): Map<string, DocumentPlace> => {
  const docs = join(corpus, "docs");
  const metas = existsSync(docs) ? walk(docs).filter((path) => path.endsWith(".yaml")) : [];
  return new Map(
    metas.map((meta) => {
      const text = TEXT_EXTENSIONS.map((extension) => meta.replace(/\.yaml$/u, extension)).find((path) => existsSync(path));
      const id = (meta.split(sep).at(-1) ?? "").replace(/\.yaml$/u, "");
      const path = relative(corpus, text ?? meta)
        .split(sep)
        .join("/");
      return [id, { path, ...metaOf(meta) }];
    }),
  );
};

/** genres.yaml with every rule file's off_for, measured or by hand: the offs chaff holds to when a user runs it. */
const userGenres = (): GenreData => withRuleOffs(parseGenres(parse(readText(join(PACKAGE_DIR, "genres.yaml")))), loadRuleOffs(join(PACKAGE_DIR, "rules")));

const caseOf = (corpus: string, file: string, documents: ReadonlyMap<string, DocumentPlace>, genres: GenreData): CorpusCase | CaseProblem => {
  const id = file.replace(/\.yaml$/u, "");
  try {
    const document = documents.get(id);
    const corpusCase = openCaseOf(parse(readFileSync(join(corpus, "expected", file), "utf8")), id, document?.path);
    if ("problem" in corpusCase || document?.genre === undefined) return corpusCase;
    return withoutOffInGenre(corpusCase, document.genre, offRulesOf(presetLevelsOf(genres, document.genre, document.language)));
  } catch (error) {
    return { id, problem: `cannot read it: ${error instanceof Error ? error.message : String(error)}` };
  }
};

const isExistingIssue = (value: unknown): value is ExistingIssue =>
  typeof value === "object" &&
  value !== null &&
  "number" in value &&
  typeof value.number === "number" &&
  "title" in value &&
  typeof value.title === "string" &&
  "body" in value &&
  typeof value.body === "string" &&
  "state" in value &&
  (value.state === "OPEN" || value.state === "CLOSED");

const readIssues = (path: string | undefined): ExistingIssue[] => {
  if (path === undefined) return [];
  const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(raw) || !raw.every(isExistingIssue)) throw new Error(`${path}: not the JSON of gh issue list --json number,title,body,state`);
  return raw;
};

const settledOfFile = (path: string): readonly SettledEntry[] => {
  const run = settledOfRun(JSON.parse(readFileSync(path, "utf8")));
  if ("problem" in run) throw new Error(`corpus-cases: ${path}: ${run.problem}`);
  return run.settled;
};

/** A missing shard would put back the entries main settles in its documents, so any shard short is an error. */
const readSettled = (dir: string | undefined, shards: string | undefined): readonly SettledEntry[] => {
  if (dir === undefined) return [];
  const files = readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .toSorted((left, right) => left.localeCompare(right, "en"));
  const expected = shards === undefined ? 1 : Number(shards);
  if (!Number.isInteger(expected) || expected < 1) throw new Error(`corpus-cases: --shards ${String(shards)}: expected a positive integer`);
  if (files.length !== expected) throw new Error(`corpus-cases: ${dir} holds ${String(files.length)} run files, expected ${String(expected)}`);
  return files.flatMap((name) => settledOfFile(join(dir, name)));
};

const main = (): void => {
  const corpus = options.corpus;
  if (corpus === undefined) throw new Error("corpus-cases: --corpus <chaff-corpus checkout> is required");
  const expectedDir = join(corpus, "expected");
  if (!existsSync(expectedDir)) throw new Error(`corpus-cases: ${expectedDir} does not exist`);
  const documents = documentPlaces(corpus);
  const genres = userGenres();
  const files = readdirSync(expectedDir)
    .filter((name) => name.endsWith(".yaml"))
    .toSorted((left, right) => left.localeCompare(right, "en"));
  const cases = files.map((file) => caseOf(corpus, file, documents, genres));
  const plan = planIssues(cases, readIssues(options.issues), readSettled(options.main, options.shards));
  if (options.plan !== undefined) writeFileSync(options.plan, `${JSON.stringify(plan, null, 2)}\n`);
  if (options["judge-list"] !== undefined) writeFileSync(options["judge-list"], judgeListOf(cases));
  console.log(planSummary(plan));
};

main();
