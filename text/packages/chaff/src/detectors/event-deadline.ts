// deadline-after-event: the reading half. The event-date, registration, deadline and follow-up words come from the language's
// lexicons (event-date-label, event-day-label, event-registration-word, event-deadline-word, event-aside,
// event-ticket-word, event-payment-word, event-bill-word, event-trip-word, event-start-label, event-payment-deadline-word, event-due-word); the dates are the structure tree's,
// and the lines are read with code masked.
import type { Detector, Finding, ProseDocument } from "../plugin.ts";
import { deadlinesAfterEvent, type EventDeadlineWords } from "../structure/deadline-after-event.ts";
import { proseAndTablesOf } from "../table-text.ts";
import { datedPoints, quoteAt } from "./structure-tree.ts";
import { readableDates, withReadableDates } from "./readable-dates.ts";

const patternsOf = (doc: ProseDocument, lexicon: string): string[] => (doc.lexicons[lexicon] ?? []).map((entry) => entry.pattern);

const wordsOf = (doc: ProseDocument): EventDeadlineWords => ({
  events: patternsOf(doc, "event-date-label"),
  days: patternsOf(doc, "event-day-label"),
  registrations: patternsOf(doc, "event-registration-word"),
  deadlines: patternsOf(doc, "event-deadline-word"),
  asides: patternsOf(doc, "event-aside"),
  tickets: patternsOf(doc, "event-ticket-word"),
  payments: patternsOf(doc, "event-payment-word"),
  bills: patternsOf(doc, "event-bill-word"),
  trips: patternsOf(doc, "event-trip-word"),
  starts: patternsOf(doc, "event-start-label"),
  paymentDeadlines: patternsOf(doc, "event-payment-deadline-word"),
  dues: patternsOf(doc, "event-due-word"),
});

export const eventDeadline: Detector = (doc): Finding[] => {
  if (doc.structure === undefined) return [];
  const sentences = doc.sentences.map((sentence) => sentence.span);
  return deadlinesAfterEvent(proseAndTablesOf(doc), datedPoints(doc.structure), sentences, wordsOf(doc), doc.markup?.headings[0]?.text).map((issue) => ({
    rule: "deadline-after-event",
    severity: "error",
    line: 0,
    column: 0,
    quote: quoteAt(doc.source, issue.offset),
    ...(issue.kind === "payment" ? { variant: "payment" } : {}),
    values: { ...withReadableDates(issue.values, ["deadline", "event"], readableDates(doc)), offset: issue.offset },
  }));
};
