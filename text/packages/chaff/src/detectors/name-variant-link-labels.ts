// name-variant: the labels of links to one place name one thing, so two labels there that differ only in their spaces
// ([Route Table Object](#route-table-object) and [RouteTable Object](#route-table-object)) are one name written two ways.
// Code marks around a label are not part of it. Pure.
import type { MarkupLink } from "../plugin.ts";
import type { Found } from "./name-variant-two-things.ts";

/** The label of an inline link, from its opening bracket. */
const LABEL = /^\[([^\]\n]+)\]\(/u;
/** Code marks around a whole label: [`RouteTable Object`]. */
const CODE_MARKS = /^(`*)([^`]+)\1$/u;
const SPACES = /\s+/gu;

/** The usual label is written this many times at least, the other once. */
const MIN_USUAL_COUNT = 2;

type Label = { readonly offset: number; readonly name: string; readonly destination: string };

/** The labels of the document's inline links (the parser leaves out those in code). */
const labelsIn = (source: string, links: readonly MarkupLink[]): Label[] =>
  links.flatMap((link) => {
    const bare = CODE_MARKS.exec(LABEL.exec(source.slice(link.start, link.end))?.[1] ?? "");
    if (bare === null) return [];
    const marks = bare[1] ?? "";
    return [{ offset: link.start + 1 + marks.length, name: bare[2] ?? "", destination: link.destination }];
  });

type Counts = ReadonlyMap<string, number>;

const countsOf = (labels: readonly Label[]): Counts =>
  labels.reduce((counts, label) => counts.set(label.name, (counts.get(label.name) ?? 0) + 1), new Map<string, number>());

/** The label written most often to the same place with the same letters and other spaces, when written often enough. */
const usualOf = (label: Label, labels: readonly Label[], counts: Counts): string | undefined => {
  const key = label.name.replace(SPACES, "");
  const others = labels.filter((other) => other.destination === label.destination && other.name !== label.name && other.name.replace(SPACES, "") === key);
  const usual = others.map((other) => other.name).toSorted((left, right) => (counts.get(right) ?? 0) - (counts.get(left) ?? 0))[0];
  return usual !== undefined && (counts.get(usual) ?? 0) >= MIN_USUAL_COUNT ? usual : undefined;
};

/** Link labels written once with other spaces than the label used for the same place twice or more. */
export const linkLabelFindingsOf = (source: string, links: readonly MarkupLink[]): Found[] => {
  const labels = labelsIn(source, links);
  const counts = countsOf(labels);
  return labels.flatMap((label) => {
    const usual = counts.get(label.name) === 1 ? usualOf(label, labels, counts) : undefined;
    return usual === undefined ? [] : [{ offset: label.offset, name: label.name, usual, kind: "spelling" }];
  });
};
