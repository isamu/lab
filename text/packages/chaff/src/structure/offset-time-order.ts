import type { Span } from "../plugin.ts";
import type { StructureIssue } from "./issues.ts";
import { dayOf, lineTextAt, zoneOf } from "./labelled-time-order.ts";
import { dayShiftOf, isWordAt, SECONDS_PER_DAY, type DateSpan, type Mark, type TimeSpan, type TimeWords } from "./time-marks.ts";

/**
 * A time written as a length after something (止まってから21分後の21:58, at 9:58 PM, 21 minutes after sending stopped): it
 * comes after what it is counted from, so it cannot be earlier than the first time the section wrote before it, on the
 * same date and in the same time zone. A time more than half a day back is past midnight (23:50, then 0:05), as
 * time-order reads a day's schedule. The words that join a length to a time come from the language packages. Pure.
 */

export type OffsetInputs = {
  readonly source: string;
  readonly times: readonly TimeSpan[];
  readonly dates: readonly DateSpan[];
  readonly words: TimeWords;
  /** Lengths of time written in the text (21分, 2 hours). */
  readonly lengths: readonly Span[];
  /** before: between the length and the time (21分後の21:58, two hours later, at 7:55 PM); after: after the length that follows the time (9:58 PM, 21 minutes after). */
  readonly marks: readonly Mark[];
};

const HALF_DAY = SECONDS_PER_DAY / 2;
const HEADING = /^#{1,6}\s/u;
/** What may sit between a time and the length after it: a comma and spaces. */
const SEPARATORS = /^[\s,、，]*$/u;

const sectionStart = (source: string, offset: number): number => {
  const lines = source.slice(0, offset).split("\n");
  const index = lines.findLastIndex((line) => HEADING.test(line));
  return index === -1 ? 0 : lines.slice(0, index).join("\n").length;
};

const folded = (text: string): string => text.replace(/\s+/gu, " ").trim().toLowerCase();

const markedBefore = (source: string, length: Span, time: TimeSpan, marks: readonly Mark[]): boolean => {
  const between = folded(source.slice(length.end, time.start));
  return marks.some((mark) => mark.position === "before" && folded(mark.pattern) === between);
};

const markedAfter = (source: string, time: TimeSpan, length: Span, marks: readonly Mark[]): boolean => {
  if (!SEPARATORS.test(source.slice(time.end, length.start))) return false;
  const rest = source.slice(length.end);
  const at = rest.length - rest.trimStart().length;
  return marks.some((mark) => mark.position === "after" && isWordAt(rest.toLowerCase(), at, mark.pattern.toLowerCase()));
};

/** The length a time is written as being after, or undefined when the time is not written so. */
const lengthOf = ({ source, lengths, marks }: OffsetInputs, time: TimeSpan): Span | undefined =>
  lengths.find(
    (length) =>
      (length.end <= time.start && markedBefore(source, length, time, marks)) || (length.start >= time.end && markedAfter(source, time, length, marks)),
  );

const secondsAt = ({ source, words }: OffsetInputs, time: TimeSpan): number => {
  const lineStart = source.lastIndexOf("\n", time.start - 1) + 1;
  return dayShiftOf(source.slice(lineStart, time.start), source, time.end, words) * SECONDS_PER_DAY + time.seconds;
};

const sameDay = (inputs: OffsetInputs, first: TimeSpan, time: TimeSpan): boolean => {
  const zone = zoneOf(lineTextAt(inputs.source, first.start), inputs.words);
  return (
    dayOf(inputs.source, inputs.dates, first.start) === dayOf(inputs.source, inputs.dates, time.start) &&
    zone !== undefined &&
    zone === zoneOf(lineTextAt(inputs.source, time.start), inputs.words)
  );
};

const isEarlier = (inputs: OffsetInputs, first: TimeSpan, time: TimeSpan): boolean => {
  const back = secondsAt(inputs, first) - secondsAt(inputs, time);
  return back > 0 && back <= HALF_DAY && sameDay(inputs, first, time);
};

/** Every time written as a length after something that is earlier than the first time of its section. */
export const offsetTimesOutOfOrder = (inputs: OffsetInputs): StructureIssue[] =>
  inputs.times.flatMap((time) => {
    const length = lengthOf(inputs, time);
    if (length === undefined) return [];
    const from = sectionStart(inputs.source, time.start);
    const first = inputs.times.find((candidate) => candidate.start >= from && candidate.end <= time.start);
    if (first === undefined || !isEarlier(inputs, first, time)) return [];
    const { source } = inputs;
    return [
      {
        offset: time.start,
        values: { time: source.slice(time.start, time.end), length: source.slice(length.start, length.end), previous: source.slice(first.start, first.end) },
      },
    ];
  });
