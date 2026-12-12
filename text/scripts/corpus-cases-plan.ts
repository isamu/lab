// Which lab issues the open chaff-corpus cases need: one issue per document that still has a `false-positive` or
// `missed` entry lint can act on in isamu/chaff-corpus's expected/<id>.yaml, and one summary issue for the entries of
// `chaff test` judge rules (`test:*`). An entry marked `needs: reading` is in neither. Pure; corpus-cases.ts reads the
// files and the issues. An entry chaff on lab's main already settles (corpus-cases-settled.ts) is left out too: nothing
// is left to do in lab, and the corpus records it when it follows the next release.
import { offInGenreComment, offInGenreNote } from "./corpus-cases-off.ts";
import { splitSettled, type SettledEntry } from "./corpus-cases-settled.ts";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

type OpenEntryFields = {
  readonly verdict: "false-positive" | "missed";
  readonly rule: string;
  readonly line: number;
  readonly note?: string;
};

/**
 * An entry chaff still gets wrong: a finding it should not give, or one it should give and does not. `text` is the text
 * at the finding (a false positive) or what a reader expects there (a miss); a finding on a document that may not be
 * redistributed is known only by the `sha256` of its text.
 */
export type OpenEntry = OpenEntryFields & ({ readonly text: string } | { readonly sha256: string });

/** One document's open entries, and where it lives in the corpus repository (paths relative to its root). */
export type CorpusCase = {
  readonly id: string;
  /** The open entries lint can act on. */
  readonly entries: readonly OpenEntry[];
  /** The open entries of `chaff test` judge rules, which lint cannot resolve: listed in the judge cases issue. */
  readonly judgeEntries: readonly OpenEntry[];
  /** How many open entries say `needs: reading`: judged, but no rule can decide them without reading. */
  readonly readingEntries: number;
  /** How many open entries lint can act on are settled by chaff on lab's main, and so left out of `entries`. */
  readonly settledOnMain?: number;
  /** How many false positives are on a rule the document's genre turns off, and so left out of `entries` (corpus-cases-off.ts). */
  readonly offInGenre?: { readonly genre: string; readonly entries: number };
  readonly expectedPath: string;
  /** The document's text, or its .yaml when the text may not be redistributed; undefined when docs/ has neither. */
  readonly documentPath?: string;
};

/** A document whose expected file cannot be read: its issue is left as it is. */
export type CaseProblem = { readonly id: string; readonly problem: string };

/** A lab issue labelled corpus-case, as `gh issue list --json number,title,body,state` gives it. */
export type ExistingIssue = { readonly number: number; readonly title: string; readonly body: string; readonly state: "OPEN" | "CLOSED" };

export type IssueAction =
  | { readonly kind: "create"; readonly id: string; readonly title: string; readonly body: string }
  | { readonly kind: "update"; readonly id: string; readonly number: number; readonly title: string; readonly body: string; readonly reopen: boolean }
  | { readonly kind: "close"; readonly id: string; readonly number: number; readonly comment: string };

export type IssuePlan = {
  readonly actions: readonly IssueAction[];
  /** Ids whose open issue already says what the corpus says. */
  readonly unchanged: readonly string[];
  readonly problems: readonly CaseProblem[];
  /** The documents some of whose open entries chaff on lab's main settles, and how many. */
  readonly settledOnMain: readonly { readonly id: string; readonly entries: number }[];
};

export const CORPUS_REPOSITORY = "isamu/chaff-corpus";
const BLOB_BASE = `https://github.com/${CORPUS_REPOSITORY}/blob/main/`;
const MAX_TITLE_LENGTH = 200;
const OPEN_VERDICTS: readonly string[] = ["false-positive", "missed"];
const KNOWN_VERDICTS: readonly string[] = ["correct", "unjudged", ...OPEN_VERDICTS];
const NEEDS_READING = "reading";
const SHA256_PATTERN = /^[0-9a-f]{64}$/u;
const HASHED_TEXT = "(text not shown: the document may not be redistributed)";
const JUDGE_RULE_PREFIX = "test:";
/** The marker id of the one issue that lists the judge entries of every document. */
export const JUDGE_CASES_ID = "judge-cases";
export const JUDGE_CASES_TITLE = "chaff-corpus: judge cases (chaff test)";
/** GitHub refuses an issue body longer than this many characters. */
export const ISSUE_BODY_LIMIT = 65_536;

/** The hidden line that ties an issue to its document, so a rerun finds it again whatever its title became. */
export const markerOf = (id: string): string => `<!-- corpus-case: ${id} -->`;

const MARKER_PATTERN = /^<!-- corpus-case: (\S+) -->$/mu;

/** The document id an issue body is marked with, or undefined for an issue this sync did not write. */
export const markedId = (body: string): string | undefined => MARKER_PATTERN.exec(body)?.[1];

const isOpenVerdict = (value: unknown): value is OpenEntry["verdict"] => typeof value === "string" && OPEN_VERDICTS.includes(value);

const isAbsentOr = (value: unknown, isValid: (present: unknown) => boolean): boolean => value === undefined || value === null || isValid(value);

const missedQuoteProblem = (raw: Readonly<Record<string, unknown>>): string | undefined => (typeof raw["what"] === "string" ? undefined : "has no what");

/** A finding quotes its text, or keeps only its sha256 when the document may not be redistributed: exactly one of the two. */
const findingQuoteProblem = (raw: Readonly<Record<string, unknown>>): string | undefined => {
  const hasText = raw["text"] !== undefined;
  const hasHash = raw["sha256"] !== undefined;
  if (hasText && hasHash) return "has both text and sha256";
  if (hasHash) return typeof raw["sha256"] === "string" && SHA256_PATTERN.test(raw["sha256"]) ? undefined : "has a sha256 that is not 64 lowercase hex digits";
  return typeof raw["text"] === "string" ? undefined : "has no text or sha256";
};

const entryProblem = (raw: unknown, index: number): string | undefined => {
  const where = `findings[${String(index)}]`;
  if (!isRecord(raw)) return `${where} is not a mapping`;
  if (typeof raw["rule"] !== "string" || raw["rule"] === "") return `${where} has no rule`;
  if (!Number.isInteger(raw["line"]) || Number(raw["line"]) < 1) return `${where} has no positive line`;
  if (typeof raw["verdict"] !== "string" || !KNOWN_VERDICTS.includes(raw["verdict"])) return `${where} has an unknown verdict`;
  const quoteProblem = raw["verdict"] === "missed" ? missedQuoteProblem(raw) : findingQuoteProblem(raw);
  if (quoteProblem !== undefined) return `${where} ${quoteProblem}`;
  if (!isAbsentOr(raw["needs"], (needs) => needs === NEEDS_READING)) return `${where} has a needs that is not "${NEEDS_READING}"`;
  return isAbsentOr(raw["note"], (note) => typeof note === "string") ? undefined : `${where} has a note that is not text`;
};

const isJudgeEntry = (entry: OpenEntry): boolean => entry.rule.startsWith(JUDGE_RULE_PREFIX);

const needsReading = (raw: Readonly<Record<string, unknown>>): boolean => raw["needs"] === NEEDS_READING;

const quoteOf = (raw: Readonly<Record<string, unknown>>): { readonly text: string } | { readonly sha256: string } => {
  if (raw["verdict"] === "missed") return { text: String(raw["what"]) };
  return typeof raw["sha256"] === "string" ? { sha256: raw["sha256"] } : { text: String(raw["text"]) };
};

const openEntryOf = (raw: Readonly<Record<string, unknown>>): OpenEntry[] => {
  const verdict = raw["verdict"];
  if (!isOpenVerdict(verdict) || needsReading(raw)) return [];
  const entry: OpenEntry = { verdict, rule: String(raw["rule"]), line: Number(raw["line"]), ...quoteOf(raw) };
  return [typeof raw["note"] === "string" && raw["note"] !== "" ? { ...entry, note: raw["note"] } : entry];
};

const quoteKey = (entry: OpenEntry): string => ("text" in entry ? entry.text : entry.sha256);

const entryOrder = (left: OpenEntry, right: OpenEntry): number =>
  left.line - right.line || left.rule.localeCompare(right.rule, "en") || quoteKey(left).localeCompare(quoteKey(right), "en");

/**
 * The open entries of expected/<id>.yaml, already parsed from YAML, or why it cannot be read. Any malformed entry makes
 * the whole file a problem: closing an issue because its entries could not be read would report a case as resolved.
 */
export const openCaseOf = (raw: unknown, id: string, documentPath: string | undefined): CorpusCase | CaseProblem => {
  if (!isRecord(raw)) return { id, problem: "the file is not a mapping" };
  if (raw["id"] !== id) return { id, problem: `its id is not "${id}" (the file name)` };
  if (id === JUDGE_CASES_ID) return { id, problem: `the id "${id}" is the judge cases issue's marker` };
  const findings = "findings" in raw ? raw["findings"] : [];
  if (!Array.isArray(findings)) return { id, problem: "findings is not a list" };
  const problems = findings.flatMap((entry: unknown, index) => entryProblem(entry, index) ?? []);
  if (problems.length > 0) return { id, problem: problems.join("; ") };
  const records = findings.filter(isRecord);
  const open = records.flatMap(openEntryOf).toSorted(entryOrder);
  const readingEntries = records.filter((record) => isOpenVerdict(record["verdict"]) && needsReading(record)).length;
  const entries = open.filter((entry) => !isJudgeEntry(entry));
  const place = { id, entries, judgeEntries: open.filter(isJudgeEntry), readingEntries, expectedPath: `expected/${id}.yaml` };
  return documentPath === undefined ? place : { ...place, documentPath };
};

/** The rules of a case in the order they first appear, for the title. */
const rulesOf = (entries: readonly OpenEntry[]): string[] => [...new Set(entries.map((entry) => entry.rule))];

export const titleOf = (corpusCase: CorpusCase): string => {
  const title = `chaff-corpus: ${corpusCase.id} — ${rulesOf(corpusCase.entries).join(", ")}`;
  return title.length <= MAX_TITLE_LENGTH ? title : `${title.slice(0, MAX_TITLE_LENGTH - 1)}…`;
};

/** Corpus text in an issue: an @ that would mention someone is broken with a zero-width space, newlines become spaces. */
const inert = (text: string): string => text.replaceAll("@", "@\u200b").replaceAll(/\r?\n/gu, " ");

/** A code span that holds any text, backticks included. */
const codeSpan = (text: string): string => {
  if (text.trim() === "") return "(no text at the position)";
  const longestRun = Math.max(0, ...[...text.matchAll(/`+/gu)].map((match) => match[0].length));
  const fence = "`".repeat(longestRun + 1);
  const padded = text.startsWith("`") || text.endsWith("`") ? ` ${text} ` : text;
  return `${fence}${padded}${fence}`;
};

const lineLink = (corpusCase: CorpusCase, line: number): string =>
  corpusCase.documentPath === undefined || corpusCase.documentPath.endsWith(".yaml")
    ? `line ${String(line)}`
    : `[line ${String(line)}](${BLOB_BASE}${corpusCase.documentPath}?plain=1#L${String(line)})`;

const entryDetail = (corpusCase: CorpusCase, entry: OpenEntry): string => {
  const note = entry.note === undefined ? "" : ` — ${inert(entry.note)}`;
  const quote = "text" in entry ? codeSpan(inert(entry.text)) : HASHED_TEXT;
  return `${lineLink(corpusCase, entry.line)}: ${quote}${note}`;
};

const entryLine = (corpusCase: CorpusCase, entry: OpenEntry): string => `- **${entry.verdict}** \`${entry.rule}\`, ${entryDetail(corpusCase, entry)}`;

const documentLine = (corpusCase: CorpusCase): string => {
  const expected = `[${corpusCase.expectedPath}](${BLOB_BASE}${corpusCase.expectedPath})`;
  const document = corpusCase.documentPath === undefined ? "" : `[the document](${BLOB_BASE}${corpusCase.documentPath}), `;
  return `Open entries for \`${corpusCase.id}\` in ${CORPUS_REPOSITORY}: ${document}${expected}.`;
};

const SETTLED_ON_MAIN =
  "Entries chaff on lab's main already settles (a false positive it no longer gives, a miss it now finds) are left out: " +
  "the corpus records them when it follows the next chaffjs release.";

const settledOnMainOf = (corpusCase: CorpusCase): number => corpusCase.settledOnMain ?? 0;

export const bodyOf = (corpusCase: CorpusCase): string =>
  [
    markerOf(corpusCase.id),
    documentLine(corpusCase),
    "",
    ...corpusCase.entries.map((entry) => entryLine(corpusCase, entry)),
    "",
    ...(settledOnMainOf(corpusCase) > 0 ? [SETTLED_ON_MAIN, ""] : []),
    `${offInGenreNote(corpusCase.offInGenre)}A \`false-positive\` is a finding chaff should not give; a \`missed\` is one it should give and does not. This issue is ` +
      "kept by the chaff corpus cases workflow from the corpus's main: it is updated when the entries change and closed " +
      "when none is left, so an edit to this body is overwritten.",
    "",
  ].join("\n");

/** A judge entry with the document it belongs to. */
type JudgeItem = { readonly corpusCase: CorpusCase; readonly entry: OpenEntry };

/** Every judge entry grouped by rule, rules and documents in name order. */
const judgeItemsByRule = (cases: readonly CorpusCase[]): [string, JudgeItem[]][] => {
  const items = cases
    .toSorted((left, right) => left.id.localeCompare(right.id, "en"))
    .flatMap((corpusCase) => corpusCase.judgeEntries.map((entry) => ({ corpusCase, entry })));
  const byRule = items.reduce((grouped, item) => grouped.set(item.entry.rule, [...(grouped.get(item.entry.rule) ?? []), item]), new Map<string, JudgeItem[]>());
  return [...byRule.entries()].toSorted(([left], [right]) => left.localeCompare(right, "en"));
};

const countOf = (count: number, one: string, many: string): string => `${String(count)} ${count === 1 ? one : many}`;

const documentCounts = (items: readonly JudgeItem[]): [CorpusCase, number][] => [
  ...items.reduce((counts, { corpusCase }) => counts.set(corpusCase, (counts.get(corpusCase) ?? 0) + 1), new Map<CorpusCase, number>()).entries(),
];

const expectedLink = (corpusCase: CorpusCase): string => `[${corpusCase.expectedPath}](${BLOB_BASE}${corpusCase.expectedPath})`;

const ruleHeading = (rule: string): string[] => [`### \`${rule}\``, ""];

/** Each judge entry under its rule. */
const judgeEntrySections = (byRule: readonly [string, JudgeItem[]][]): string[] =>
  byRule.flatMap(([rule, items]) => [
    ...ruleHeading(rule),
    ...items.map(({ corpusCase, entry }) => `- \`${corpusCase.id}\` **${entry.verdict}**, ${entryDetail(corpusCase, entry)}`),
    "",
  ]);

/** Under each rule, the documents and how many entries each has. */
const judgeDocumentSections = (byRule: readonly [string, JudgeItem[]][]): string[] =>
  byRule.flatMap(([rule, items]) => [
    ...ruleHeading(rule),
    ...documentCounts(items).map(([corpusCase, count]) => `- \`${corpusCase.id}\`: ${countOf(count, "entry", "entries")} in ${expectedLink(corpusCase)}`),
    "",
  ]);

/** Only how many entries and documents each rule has. */
const judgeRuleSection = (byRule: readonly [string, JudgeItem[]][]): string[] => [
  ...byRule.map(
    ([rule, items]) => `- \`${rule}\`: ${countOf(items.length, "entry", "entries")} in ${countOf(documentCounts(items).length, "document", "documents")}`,
  ),
  "",
];

const JUDGE_SHORTENED = ["", "The whole list is longer than an issue body can hold, so it is shortened; the entries are in each document's expected file."];

const judgeBodyWith = (sections: readonly string[], shortened: boolean): string =>
  [
    markerOf(JUDGE_CASES_ID),
    `Open entries of \`chaff test\` judge rules (\`${JUDGE_RULE_PREFIX}*\`) in ${CORPUS_REPOSITORY}. Lint cannot resolve them, so they ` +
      "are listed here instead of in each document's issue.",
    ...(shortened ? JUDGE_SHORTENED : []),
    "",
    ...sections,
    "This issue is kept by the chaff corpus cases workflow from the corpus's main: it is updated when the entries change " +
      "and closed when none is left, so an edit to this body is overwritten. An expected file that cannot be read is not " +
      "listed; the workflow's log names it.",
    "",
  ].join("\n");

/** The judge cases issue's body: every entry if it fits, else the documents per rule, else the counts per rule. */
export const judgeBodyOf = (cases: readonly CorpusCase[]): string => {
  const byRule = judgeItemsByRule(cases);
  const full = judgeBodyWith(judgeEntrySections(byRule), false);
  if (full.length <= ISSUE_BODY_LIMIT) return full;
  const documents = judgeBodyWith(judgeDocumentSections(byRule), true);
  return documents.length <= ISSUE_BODY_LIMIT ? documents : judgeBodyWith(judgeRuleSection(byRule), true);
};

const resolvedComment = (corpusCase: CorpusCase): string => {
  const { id } = corpusCase;
  if (settledOnMainOf(corpusCase) > 0) return settledComment(corpusCase);
  if (corpusCase.offInGenre !== undefined) return offInGenreComment(corpusCase.id, corpusCase.offInGenre.genre);
  const left = [
    ...(corpusCase.judgeEntries.length > 0 ? [`its \`chaff test\` judge cases, which lint cannot resolve, are tracked in "${JUDGE_CASES_TITLE}"`] : []),
    ...(corpusCase.readingEntries > 0 ? ["its `needs: reading` entries stay in the corpus as judged"] : []),
  ];
  const where = `${CORPUS_REPOSITORY}'s expected/${id}.yaml`;
  return left.length === 0
    ? `\`${id}\` has no \`false-positive\` or \`missed\` entry left in ${where}, so this case is resolved.`
    : `\`${id}\` has no \`false-positive\` or \`missed\` entry lint can act on left in ${where}, so this issue is closed: ${left.join("; ")}.`;
};

/** The comment on an issue whose remaining entries chaff on lab's main all settles. */
const settledComment = (corpusCase: CorpusCase): string =>
  `Chaff on lab's main settles every \`false-positive\` and \`missed\` entry lint can act on that is left in ${CORPUS_REPOSITORY}'s ` +
  `expected/${corpusCase.id}.yaml (a false positive it no longer gives, a miss it now finds), so nothing is left to do in lab ` +
  "and this issue is closed. The corpus records them when it follows the next chaffjs release; the issue reopens if main " +
  "stops settling one.";

const removedComment = (id: string): string => `\`${id}\` is no longer in ${CORPUS_REPOSITORY} (expected/${id}.yaml is gone), so this case is closed.`;

/** The order that puts the issue a document keeps first: the oldest open one, else the most recent closed one. */
const keptFirst = (left: ExistingIssue, right: ExistingIssue): number =>
  Number(right.state === "OPEN") - Number(left.state === "OPEN") || (left.state === "OPEN" ? left.number - right.number : right.number - left.number);

/** The marked issues of each document, the one it keeps first. */
const issuesById = (issues: readonly ExistingIssue[]): Map<string, ExistingIssue[]> =>
  issues.toSorted(keptFirst).reduce((byId, issue) => {
    const id = markedId(issue.body);
    return id === undefined ? byId : byId.set(id, [...(byId.get(id) ?? []), issue]);
  }, new Map<string, ExistingIssue[]>());

/** A second open issue with the same marker (two runs that raced, or a copied body) is closed in favour of the kept one. */
const duplicateCloses = (id: string, issues: readonly ExistingIssue[]): IssueAction[] => {
  const [kept, ...others] = issues;
  if (kept === undefined) return [];
  return others
    .filter((issue) => issue.state === "OPEN")
    .map((issue) => ({ kind: "close", id, number: issue.number, comment: `A duplicate of #${String(kept.number)}, which keeps this case.` }));
};

const actionNumber = (action: IssueAction): number => (action.kind === "create" ? 0 : action.number);

const isProblem = (item: CorpusCase | CaseProblem): item is CaseProblem => "problem" in item;

type IssueText = { readonly id: string; readonly title: string; readonly body: string };

const actionFor = ({ id, title, body }: IssueText, issue: ExistingIssue | undefined): IssueAction | undefined => {
  if (issue === undefined) return { kind: "create", id, title, body };
  const reopen = issue.state === "CLOSED";
  if (!reopen && issue.title === title && issue.body.replaceAll("\r\n", "\n").trimEnd() === body.trimEnd()) return undefined;
  return { kind: "update", id, number: issue.number, title, body, reopen };
};

const JUDGE_RESOLVED_COMMENT = `No \`chaff test\` judge entry (\`${JUDGE_RULE_PREFIX}*\`) is left open in ${CORPUS_REPOSITORY}, so this issue is closed.`;

type JudgePlan = { readonly actions: readonly IssueAction[]; readonly unchanged: boolean };

/** With no judge entry left, the issue is closed only when every expected file was read: one that was not may hold one. */
const judgePlanOf = (readable: readonly CorpusCase[], issues: readonly ExistingIssue[], anyProblem: boolean): JudgePlan => {
  if (readable.some((corpusCase) => corpusCase.judgeEntries.length > 0)) {
    const action = actionFor({ id: JUDGE_CASES_ID, title: JUDGE_CASES_TITLE, body: judgeBodyOf(readable) }, issues[0]);
    return { actions: [...(action === undefined ? [] : [action]), ...duplicateCloses(JUDGE_CASES_ID, issues)], unchanged: action === undefined };
  }
  if (anyProblem) return { actions: [], unchanged: false };
  const closes = issues
    .filter((issue) => issue.state === "OPEN")
    .map((issue): IssueAction => ({ kind: "close", id: JUDGE_CASES_ID, number: issue.number, comment: JUDGE_RESOLVED_COMMENT }));
  return { actions: closes, unchanged: false };
};

const caseText = (corpusCase: CorpusCase): IssueText => ({ id: corpusCase.id, title: titleOf(corpusCase), body: bodyOf(corpusCase) });

/** The case with the entries main settles left out, counted. */
const withoutSettled = (corpusCase: CorpusCase, settled: readonly SettledEntry[]): CorpusCase => {
  const mine = settled.filter((entry) => entry.id === corpusCase.id);
  if (mine.length === 0) return corpusCase;
  const split = splitSettled(corpusCase.entries, mine);
  return split.settled.length === 0 ? corpusCase : { ...corpusCase, entries: split.open, settledOnMain: split.settled.length };
};

const closeComment = (id: string, readable: ReadonlyMap<string, CorpusCase>): string => {
  const corpusCase = readable.get(id);
  return corpusCase === undefined ? removedComment(id) : resolvedComment(corpusCase);
};

/**
 * What to do so that the open issues are exactly the documents with open entries lint can act on, plus the judge cases
 * issue while any judge entry is open. `cases` holds every expected file the corpus has (a problem for one that cannot
 * be read); a document whose file is a problem keeps its issue as it is. `settled` holds the entries chaff on lab's main
 * settles, which are left out of the issues.
 */
export const planIssues = (
  cases: readonly (CorpusCase | CaseProblem)[],
  issues: readonly ExistingIssue[],
  settled: readonly SettledEntry[] = [],
): IssuePlan => {
  const byId = issuesById(issues);
  const readable = cases.filter((item): item is CorpusCase => !isProblem(item)).map((corpusCase) => withoutSettled(corpusCase, settled));
  const readableById = new Map(readable.map((corpusCase) => [corpusCase.id, corpusCase]));
  const open = readable.filter((corpusCase) => corpusCase.entries.length > 0);
  const opened = open.map((corpusCase) => ({ id: corpusCase.id, action: actionFor(caseText(corpusCase), byId.get(corpusCase.id)?.[0]) }));
  const openIds = new Set(open.map((corpusCase) => corpusCase.id));
  const problemIds = new Set(cases.filter(isProblem).map((problem) => problem.id));
  const touchable = [...byId.entries()].filter(([id]) => id !== JUDGE_CASES_ID && !problemIds.has(id));
  const closed = touchable
    .filter(([id]) => !openIds.has(id))
    .flatMap(([id, issues]) => issues.filter((issue) => issue.state === "OPEN").map((issue) => ({ id, issue })))
    .map(({ id, issue }): IssueAction => ({ kind: "close", id, number: issue.number, comment: closeComment(id, readableById) }));
  const duplicates = touchable.filter(([id]) => openIds.has(id)).flatMap(([id, issues]) => duplicateCloses(id, issues));
  const judge = judgePlanOf(readable, byId.get(JUDGE_CASES_ID) ?? [], problemIds.size > 0);
  return {
    actions: [...opened.flatMap((item) => item.action ?? []), ...duplicates, ...closed, ...judge.actions].toSorted(
      (left, right) => left.id.localeCompare(right.id, "en") || actionNumber(left) - actionNumber(right),
    ),
    unchanged: [...opened.filter((item) => item.action === undefined).map((item) => item.id), ...(judge.unchanged ? [JUDGE_CASES_ID] : [])],
    problems: cases.filter(isProblem),
    settledOnMain: readable.flatMap((corpusCase) => (settledOnMainOf(corpusCase) > 0 ? [{ id: corpusCase.id, entries: settledOnMainOf(corpusCase) }] : [])),
  };
};

/** The plan in a few lines, for the log and the job summary. */
export const planSummary = (plan: IssuePlan): string => {
  const count = (kind: IssueAction["kind"]): number => plan.actions.filter((action) => action.kind === kind).length;
  const lines = [
    `create ${String(count("create"))}, update ${String(count("update"))}, close ${String(count("close"))}, unchanged ${String(plan.unchanged.length)}`,
    ...plan.actions.map((action) => (action.kind === "close" ? `- close #${String(action.number)} ${action.id}` : `- ${action.kind} ${action.title}`)),
    ...plan.problems.map((problem) => `- skipped ${problem.id}: ${problem.problem}`),
    ...plan.settledOnMain.map(({ id, entries }) => `- settled on lab main: ${id} (${countOf(entries, "entry", "entries")} left out)`),
  ];
  return lines.join("\n");
};
