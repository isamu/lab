import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runCli } from "./cli-run.ts";
import { fieldPaths, type PathShape } from "./stability-census.ts";

// The machine-readable outputs docs/stability.md promises, each run on self-written documents, read as field paths.

const REPORT = [
  "# Weekly report",
  "",
  "## Results",
  "",
  "The report was written quickly and it was really very good. It is important to note that the results matter.",
  "",
  "See [the site](https://example.com) on 2024-01-02 for 3 items. The review is on 2025-02-30.",
  "",
].join("\n");

const FILES: Readonly<Record<string, string>> = {
  "report.md": REPORT,
  "rewritten.md": REPORT.replace("3 items", "4 items"),
  "quotes.json": JSON.stringify([{ address: "h1", quote: "Weekly report" }, { quote: "A sentence that is not there." }]),
  "items.jsonl": `${JSON.stringify({ id: "first", output: REPORT, reference: REPORT })}\n`,
};

/** Where an output is read from: what it printed, a file it wrote, or a file of one JSON value per line. */
type Source = { readonly from: "stdout" } | { readonly from: "file"; readonly file: string } | { readonly from: "lines"; readonly file: string };

type Output = { readonly args: readonly string[]; readonly source: Source; readonly shape?: PathShape };

export const OUTPUTS: Readonly<Record<string, Output>> = {
  "rules --json": {
    args: ["rules", "--json"],
    source: { from: "stdout" },
    shape: {
      maps: ["rules[].genres", "rules[].options"],
      opaque: ["rules[].example", "rules[].options.*", "groups[].name", "groups[].note", "rewrite_depths[].meaning"],
    },
  },
  "tree --format json": { args: ["tree", "report.md", "--format", "json"], source: { from: "stdout" }, shape: { opaque: ["attrs", "children[].attrs"] } },
  "cite --format json": { args: ["cite", "report.md", "quotes.json", "--format", "json"], source: { from: "stdout" } },
  "compare --json": {
    args: ["compare", "report.md", "rewritten.md", "--json"],
    source: { from: "stdout" },
    shape: { opaque: ["before.counts", "after.counts"] },
  },
  "facts --json": { args: ["facts", "report.md", "--json"], source: { from: "stdout" }, shape: { opaque: ["counts"] } },
  "outline --json": { args: ["outline", "report.md", "--json"], source: { from: "stdout" } },
  "outline --json (two files)": { args: ["outline", "report.md", "rewritten.md", "--json"], source: { from: "stdout" } },
  "ai-score --json": { args: ["ai-score", "report.md", "--json"], source: { from: "stdout" } },
  "fix-plan --json": { args: ["fix-plan", "report.md", "--json"], source: { from: "stdout" } },
  "grade --format json": { args: ["grade", "items.jsonl", "--format", "json"], source: { from: "stdout" }, shape: { maps: ["rules"] } },
  "grade --out": { args: ["grade", "items.jsonl", "--out", "results.jsonl"], source: { from: "lines", file: "results.jsonl" }, shape: { maps: ["rates"] } },
  "--sarif": { args: ["report.md", "--sarif", "report.sarif"], source: { from: "file", file: "report.sarif" } },
};

const valuesOf = (source: Source, out: string, dir: string): unknown[] => {
  if (source.from === "stdout") return [JSON.parse(out)];
  const text = readFileSync(join(dir, source.file), "utf8");
  return source.from === "file"
    ? [JSON.parse(text)]
    : text
        .trim()
        .split("\n")
        .map((line): unknown => JSON.parse(line));
};

/** The field paths one output has today, run in English. */
export const outputPaths = async (output: Output): Promise<Set<string>> => {
  const run = await runCli(FILES, output.args, "en_US.UTF-8");
  const values = valuesOf(output.source, run.out, run.dir);
  return new Set(values.flatMap((value) => [...fieldPaths(value, output.shape)]));
};
