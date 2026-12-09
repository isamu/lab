// due-before-issue: the reading half. The issue-date and due-date words come from the language's lexicons
// (issue-date-label, due-date-label, deadline-passed-word), and so do the words of minutes (minutes-title-word, meeting-date-label,
// action-section-heading, earlier-section-word, action-due-label, item-done-word; a record's record-title-word and record-date-label) and the other pairs of dates that must come in
// order (dated-pair-label, date-now-word, and dated-span-label for the words whose line states a period, read up to its end,
// or from its start in the group a dated-span-label entry names;
// a table whose header names both columns of a pair, from dated-pair-label and the header-only dated-column-label;
// a signature line giving a pair's later date, from the role words of dated-signer-label;
// a pair's label naming a version, End of support for 5.0.0 or 3.0.0 のサポート終了日, from dated-pair-version-word);
// the dates are the structure tree's, and the lines are read with code masked.
import type { Detector, Finding, ProseDocument } from "../plugin.ts";
import { actionDueBeforeMeeting, type ActionWords } from "../structure/action-due.ts";
import { columnDatesOutOfOrder } from "../structure/column-date-order.ts";
import { pairedDatesOutOfOrder, type OrderDate, type PairedIssue } from "../structure/labelled-date-order.ts";
import { dueBeforeIssue, type DueWords } from "../structure/due-date.ts";
import { inDocumentOrder, type StructureIssue } from "../structure/issues.ts";
import { proseAndTablesOf } from "../table-text.ts";
import { periodWordsOf } from "./range-words.ts";
import { quoteAt } from "./structure-tree.ts";
import type { VersionWords } from "../structure/versioned-label.ts";
import { readableDates, withReadableDates } from "./readable-dates.ts";

/** A record's facts table can sit well below its header date (a listing date above the table holding the move-in date). */
const MAX_RECORD_LINE_GAP = 40;

const patternsOf = (doc: ProseDocument, lexicon: string): string[] => (doc.lexicons[lexicon] ?? []).map((entry) => entry.pattern);

const wordsOf = (doc: ProseDocument): DueWords => ({
  issue: patternsOf(doc, "issue-date-label"),
  due: patternsOf(doc, "due-date-label"),
  passed: patternsOf(doc, "deadline-passed-word"),
});

const actionWordsOf = (doc: ProseDocument): ActionWords => ({
  meeting: patternsOf(doc, "meeting-date-label"),
  section: patternsOf(doc, "action-section-heading"),
  earlier: patternsOf(doc, "earlier-section-word"),
  due: patternsOf(doc, "action-due-label"),
  done: patternsOf(doc, "item-done-word"),
  minutes: patternsOf(doc, "minutes-title-word"),
});

/** A record that sets follow-up actions (an incident report, a postmortem) is read as minutes are, against its own head date. */
const recordWordsOf = (doc: ProseDocument): ActionWords => ({
  ...actionWordsOf(doc),
  meeting: patternsOf(doc, "record-date-label"),
  minutes: patternsOf(doc, "record-title-word"),
});

const versionWordsOf = (doc: ProseDocument): VersionWords => {
  const entries = doc.lexicons["dated-pair-version-word"] ?? [];
  const at = (position: "before" | "after"): string[] => entries.filter((entry) => entry.position === position).map((entry) => entry.pattern);
  return { after: at("after"), before: at("before") };
};

const orderAsidesOf = (doc: ProseDocument): string[] => [...patternsOf(doc, "deadline-passed-word"), ...patternsOf(doc, "date-now-word")];

const treeDates = (tree: NonNullable<ProseDocument["structure"]>): OrderDate[] =>
  inDocumentOrder(tree).flatMap((node) => (node.kind === "date" ? [{ offset: node.span.start, end: node.span.end, value: String(node.attrs["value"]) }] : []));

const findingOf = (doc: ProseDocument, issue: StructureIssue, variant?: string): Finding => ({
  rule: "due-before-issue",
  severity: "error",
  line: 0,
  column: 0,
  quote: quoteAt(doc.source, issue.offset),
  values: { ...withReadableDates(issue.values, ["due", "issued", "meeting", "later", "earlier"], readableDates(doc)), offset: issue.offset },
  ...(variant === undefined ? {} : { variant }),
});

const variantOf = (issue: PairedIssue): string => {
  if (issue.fromStart === true) return "period-start";
  return issue.period ? "period" : "order";
};

const actionFindings = (doc: ProseDocument, text: string, dates: readonly OrderDate[]): Finding[] => {
  const headings = doc.markup?.headings ?? [];
  const meeting = actionDueBeforeMeeting(text, dates, headings, actionWordsOf(doc));
  const taken = new Set(meeting.map((issue) => issue.offset));
  const record = actionDueBeforeMeeting(text, dates, headings, recordWordsOf(doc)).filter((issue) => !taken.has(issue.offset));
  return [...meeting.map((issue) => findingOf(doc, issue, "meeting")), ...record.map((issue) => findingOf(doc, issue, "record"))];
};

export const dueDate: Detector = (doc): Finding[] => {
  if (doc.structure === undefined) return [];
  const text = proseAndTablesOf(doc);
  const dates = treeDates(doc.structure);
  const pairs = doc.lexicons["dated-pair-label"] ?? [];
  const spanEntries = doc.lexicons["dated-span-label"] ?? [];
  const spans = { ...periodWordsOf(doc, [...new Set(spanEntries.map((entry) => entry.pattern))]), entries: spanEntries };
  return [
    ...dueBeforeIssue(text, dates, wordsOf(doc)).map((issue) => findingOf(doc, issue)),
    ...pairedDatesOutOfOrder(text, dates, pairs, orderAsidesOf(doc), MAX_RECORD_LINE_GAP, {
      spans,
      whole: doc.source,
      signers: doc.lexicons["dated-signer-label"] ?? [],
      versions: versionWordsOf(doc),
    }).map((issue) => findingOf(doc, issue, variantOf(issue))),
    ...columnDatesOutOfOrder(text, dates, [...pairs, ...(doc.lexicons["dated-column-label"] ?? [])], orderAsidesOf(doc)).map((issue) =>
      findingOf(doc, issue, "order"),
    ),
    ...actionFindings(doc, text, dates),
  ];
};
