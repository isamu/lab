import { linesOf, type Line } from "../structure/lines.ts";
import { isTotalLabel } from "../structure/total.ts";
import type { DateSpan, Mark, TimeSpan } from "../structure/time-marks.ts";
import { labelOf, type TimeLength } from "./time-lengths.ts";

/**
 * A stated length beside the labelled times it lasts between: 発生時刻 14:05, 復旧時刻 15:47, 影響時間 1時間42分 on lines
 * (or list items, or a table's first column) near each other. A line starting with a length word and holding one length is
 * compared with the nearest line starting with a start word and the nearest starting with an end word, each holding one
 * time. Times of different dates, an end not after its start (past midnight), a rough length (約2時間) and a difference
 * smaller than the unit the length is written in (2時間 for 1:42) are not compared. Pure.
 */
export type SpanLengthWords = {
  readonly start: readonly string[];
  readonly end: readonly string[];
  readonly length: readonly string[];
  readonly approximate: readonly Mark[];
};

export type SpanLengthMismatch = { readonly start: TimeSpan; readonly end: TimeSpan; readonly length: TimeLength; readonly expected: number };

/** How many lines from the length the start and the end may be and still be read as the same record's. */
const MAX_LINE_GAP = 5;
const SECONDS_PER_MINUTE = 60;

type Kind = "start" | "end" | "length";
type Read = { readonly line: Line; readonly index: number; readonly kind: Kind };

const lineEnd = (line: Line): number => line.start + line.text.length;

const onlyOneIn = <T extends { readonly start: number; readonly end: number }>(items: readonly T[], line: Line): T | undefined => {
  const on = items.filter((item) => item.start >= line.start && item.end <= lineEnd(line));
  return on.length === 1 ? on[0] : undefined;
};

const startsWithAny = (text: string, words: readonly string[]): boolean => words.some((word) => isTotalLabel(text, [word]));

const kindOf = (text: string, words: SpanLengthWords): Kind | undefined => {
  if (startsWithAny(text, words.length)) return "length";
  if (startsWithAny(text, words.start)) return "start";
  return startsWithAny(text, words.end) ? "end" : undefined;
};

/** The time on the labelled line of a kind written closest to the length line, within the gap. */
const nearestTime = (reads: readonly Read[], at: number, kind: Kind, times: readonly TimeSpan[]): { time: TimeSpan; line: Line } | undefined => {
  const near = reads
    .filter((read) => read.kind === kind && Math.abs(read.index - at) <= MAX_LINE_GAP)
    .toSorted((left, right) => Math.abs(left.index - at) - Math.abs(right.index - at))[0];
  const time = near === undefined ? undefined : onlyOneIn(times, near.line);
  return near === undefined || time === undefined ? undefined : { time, line: near.line };
};

const datesOn = (dates: readonly DateSpan[], line: Line): string =>
  dates
    .filter((date) => date.start >= line.start && date.end <= lineEnd(line))
    .map((date) => date.value)
    .join(",");

export const labelledSpanLengthMismatches = (
  text: string,
  times: readonly TimeSpan[],
  lengths: readonly TimeLength[],
  dates: readonly DateSpan[],
  words: SpanLengthWords,
): SpanLengthMismatch[] => {
  if (words.start.length === 0 || words.end.length === 0 || words.length.length === 0) return [];
  const reads = linesOf(text).flatMap((line, index): Read[] => {
    const kind = kindOf(line.text, words);
    return kind === undefined ? [] : [{ line, index, kind }];
  });
  return reads.flatMap((read) => {
    const length = read.kind === "length" ? onlyOneIn(lengths, read.line) : undefined;
    if (length === undefined || labelOf(text, length, words.approximate) !== undefined) return [];
    const start = nearestTime(reads, read.index, "start", times);
    const end = nearestTime(reads, read.index, "end", times);
    if (start === undefined || end === undefined || datesOn(dates, start.line) !== datesOn(dates, end.line)) return [];
    const expected = (end.time.seconds - start.time.seconds) / SECONDS_PER_MINUTE;
    return expected > 0 && Math.abs(expected - length.minutes) >= length.unit ? [{ start: start.time, end: end.time, length, expected }] : [];
  });
};
