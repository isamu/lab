// What each speaker said in verbatim minutes or an interview (○事務局 on its own line, the words under it). The words are the
// speaker's, recorded; the writer of the document did not choose them. Pure.
import type { Span } from "./plugin.ts";
import { speakerLabels } from "./speaker-labels.ts";

const HEADING = /^ {0,3}#{1,6}[ \t]/gmu;

/** From each speaker's name to the next name, heading or the end. None when the document does not read as a dialogue. */
export const spokenTurns = (source: string): Span[] => {
  const labels = speakerLabels(source);
  if (labels.length === 0) return [];
  const stops = [...labels.map((label) => label.start), ...[...source.matchAll(HEADING)].map((match) => match.index), source.length].toSorted((a, b) => a - b);
  const nextStop = new Map(stops.map((stop, index) => [stop, stops[index + 1] ?? source.length] as const));
  return labels.map((label) => ({ start: label.start, end: nextStop.get(label.start) ?? source.length }));
};
