// The accuracy page's numbers: a run of isamu/chaff-corpus's runner over this checkout's chaff, kept in
// site/src/data/accuracy.json by scripts/accuracy.ts. Pure, so the tests can import it without Astro.

/** One row of the runner's tables: the judged outcomes of the findings in one genre (or in all of them). */
export type AccuracyCounts = {
  readonly key: string;
  readonly correct: number;
  readonly correctLost: number;
  readonly falsePositive: number;
  readonly missed: number;
  readonly toJudge: number;
};

/** What the page shows, and where it came from. */
export type Accuracy = {
  readonly command: string;
  readonly chaffjs: string;
  readonly labCommit: string;
  readonly corpusCommit: string;
  readonly measured: string;
  readonly documents: number;
  readonly notRun: number;
  readonly all: AccuracyCounts;
  readonly genres: readonly AccuracyCounts[];
  readonly origins: readonly AccuracyCounts[];
};

/** Where a run's report and checkouts came from; the report itself holds the rest. */
export type AccuracySource = Pick<Accuracy, "command" | "labCommit" | "corpusCommit" | "measured">;

const HEADER = /^# chaff-corpus: chaffjs (\S+), (\d+) documents$/mu;
const ALL_ROW = "**all**";
const COLUMNS = ["correct kept", "correct lost", "false positive still", "missed still", "to judge"] as const;
type Column = (typeof COLUMNS)[number];

const cellsOf = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/u, "")
    .replace(/\|$/u, "")
    .split("|")
    .map((cell) => cell.trim());

const sectionLines = (report: string, heading: string): string[] => {
  const lines = report.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return end === -1 ? rest : rest.slice(0, end);
};

const tableLines = (report: string, heading: string): string[] =>
  sectionLines(report, heading).filter((line) => line.trim().startsWith("|"));

const numberAt = (cells: readonly string[], header: readonly string[], column: Column): number => {
  const index = header.indexOf(column);
  const value = Number(cells[index]);
  if (index === -1 || !Number.isInteger(value)) throw new Error(`accuracy: no whole number under "${column}" in | ${cells.join(" | ")} |`);
  return value;
};

const countsOf = (cells: readonly string[], header: readonly string[]): AccuracyCounts => ({
  key: cells[0] ?? "",
  correct: numberAt(cells, header, "correct kept"),
  correctLost: numberAt(cells, header, "correct lost"),
  falsePositive: numberAt(cells, header, "false positive still"),
  missed: numberAt(cells, header, "missed still"),
  toJudge: numberAt(cells, header, "to judge"),
});

/** Pure: one of the report's tables (its header row, the alignment row, a row per key, then **all**). */
export const tableOf = (report: string, heading: string): AccuracyCounts[] => {
  const [headerLine, , ...rows] = tableLines(report, heading);
  if (headerLine === undefined) return [];
  const header = cellsOf(headerLine);
  return rows.map((line) => countsOf(cellsOf(line), header));
};

const withoutAll = (rows: readonly AccuracyCounts[]): AccuracyCounts[] => rows.filter((row) => row.key !== ALL_ROW);

/** Pure: the page's numbers from the runner's Markdown report. Throws when the report is not one. */
export const accuracyOf = (report: string, source: AccuracySource): Accuracy => {
  const header = HEADER.exec(report);
  const genreRows = tableOf(report, "By genre");
  const all = genreRows.find((row) => row.key === ALL_ROW);
  if (header === null || all === undefined) throw new Error("accuracy: not a chaff-corpus report (no header or no By genre table)");
  return {
    ...source,
    chaffjs: header[1] ?? "",
    documents: Number(header[2]),
    notRun: sectionLines(report, "Not run").filter((line) => line.startsWith("- ")).length,
    all: { ...all, key: "all" },
    genres: withoutAll(genreRows),
    origins: withoutAll(tableOf(report, "By origin")),
  };
};

/** The findings people judged and chaff still gives: right ones and false positives. */
export const judgedOf = (counts: AccuracyCounts): number => counts.correct + counts.falsePositive;

/** Pure: of the judged findings chaff gives, the share that is right, as the runner computes it; undefined with none judged. */
export const precisionOf = (counts: AccuracyCounts): number | undefined => {
  const judged = judgedOf(counts);
  return judged === 0 ? undefined : counts.correct / judged;
};

const PERCENT = 100;

/** A share as the page writes it, to one decimal place; a dash when there is nothing to divide. */
export const percentOf = (ratio: number | undefined): string => (ratio === undefined ? "–" : `${(ratio * PERCENT).toFixed(1)}%`);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const COUNT_FIELDS = ["correct", "correctLost", "falsePositive", "missed", "toJudge"] as const;
const TEXT_FIELDS = ["command", "chaffjs", "labCommit", "corpusCommit", "measured"] as const;

const isCounts = (value: unknown): value is AccuracyCounts =>
  isObject(value) && typeof value["key"] === "string" && COUNT_FIELDS.every((field) => Number.isInteger(value[field]));

const isCountsList = (value: unknown): boolean => Array.isArray(value) && value.every(isCounts);

/** Whether a parsed file is what scripts/accuracy.ts writes. */
export const isAccuracy = (value: unknown): value is Accuracy =>
  isObject(value) &&
  TEXT_FIELDS.every((field) => typeof value[field] === "string") &&
  Number.isInteger(value["documents"]) &&
  Number.isInteger(value["notRun"]) &&
  isCounts(value["all"]) &&
  isCountsList(value["genres"]) &&
  isCountsList(value["origins"]);
