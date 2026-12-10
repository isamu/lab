// One version written two ways in one document: 2.4.0 and v2.4.0, or 3.0.0 and 3.0. Pure: reads the text it is given.

/** A version as written. full is its three parts without the v (2.4.0); form says how it was written; line counts from 0. */
export type VersionMention = {
  readonly offset: number;
  readonly line: number;
  readonly written: string;
  readonly full: string;
  readonly form: VersionForm;
};
type VersionForm = "bare" | "v" | "short";

export type VersionNotationVariant = { readonly offset: number; readonly written: string; readonly usual: string };

/** A version of three dotted parts, with or without v (2.4.0, v2.4.0), or of two parts (3.0). */
const VERSION = /(?<![\p{L}\p{N}._/\\@:-])(?<v>[vV])?(?<major>\d{1,4})\.(?<minor>\d{1,4})(?:\.(?<patch>\d{1,4}))?(?![\p{L}\p{N}%]|[._/\\:-][\p{L}\p{N}])/gu;

const OPENING_QUOTE = "“";
const CLOSING_QUOTE = "”";

const formOf = (v: string | undefined, patch: string | undefined): VersionForm | undefined => {
  if (patch !== undefined) return v === undefined ? "bare" : "v";
  return v === undefined ? "short" : undefined;
};

const countIn = (text: string, char: string): number => text.split(char).length - 1;

/** Whether the offset is inside a quotation in curly double quotes on its line (a cited title: “Mirador v3.0.0 is released”). */
const quoted = (text: string, offset: number): boolean => {
  const before = text.slice(text.lastIndexOf("\n", offset - 1) + 1, offset);
  return countIn(before, OPENING_QUOTE) > countIn(before, CLOSING_QUOTE);
};

/** The versions in a text, with their line. Versions inside a quotation in curly double quotes are another text's words. */
export const versionMentionsIn = (text: string): VersionMention[] =>
  [...text.matchAll(VERSION)].flatMap((match) => {
    const { v, major, minor, patch } = match.groups ?? {};
    const form = formOf(v, patch);
    if (form === undefined || major === undefined || minor === undefined || quoted(text, match.index)) return [];
    const line = countIn(text.slice(0, match.index), "\n");
    return [{ offset: match.index, line, written: match[0], full: `${major}.${minor}.${patch ?? "0"}`, form }];
  });

const countOf = (mentions: readonly VersionMention[], form: VersionForm): number => mentions.filter((mention) => mention.form === form).length;

/** The form the document writes three-part versions in: bare or v, whichever it uses more; none on a tie. */
const usualPrefix = (mentions: readonly VersionMention[]): VersionForm | undefined => {
  const [bare, v] = [countOf(mentions, "bare"), countOf(mentions, "v")];
  if (bare === v) return undefined;
  return bare > v ? "bare" : "v";
};

const spelled = (full: string, form: VersionForm): string => (form === "v" ? `v${full}` : full);

const writtenAs = (mentions: readonly VersionMention[], full: string, form: VersionForm): VersionMention[] =>
  mentions.filter((mention) => mention.full === full && mention.form === form);

/**
 * How far apart, in lines, the two ways of writing one version may stand. Minutes that gather the reports of many projects use one
 * number for different releases far apart; a document that names one release twice does so within a page.
 */
const MAX_LINES_APART = 50;

/** Whether the version is written in the usual form near the mention. */
const usualNearby = (mentions: readonly VersionMention[], mention: VersionMention, usual: VersionForm): boolean =>
  writtenAs(mentions, mention.full, usual).some((other) => Math.abs(other.line - mention.line) <= MAX_LINES_APART);

/** The fewest times the three-part form is written for a lone two-part form to count as a slip from it. */
const MIN_FULL_COUNT = 2;

/**
 * The two-part forms (3.0) that stand for a three-part one the document writes (3.0.0). Many of them (Go 1.23, OAS 3.1) are
 * the document's way of naming a release line, not slips: only a lone one, whose three-part form is written at least twice,
 * is kept.
 */
const shortSlips = (mentions: readonly VersionMention[], usual: VersionForm): VersionMention[] => {
  const shorts = mentions.filter((mention) => mention.form === "short" && writtenAs(mentions, mention.full, usual).length > 0);
  const [lone] = shorts;
  return shorts.length === 1 && lone !== undefined && writtenAs(mentions, lone.full, usual).length >= MIN_FULL_COUNT ? [lone] : [];
};

/**
 * A version written in the less used form, when the same version is written in the usual form nearby: v2.4.0 in a document
 * that writes 2.4.0 (and its versions without v more often than with), or a lone 3.0 in a document that writes 3.0.0 at least
 * twice. A two-part number is read as a version only when its three-part form is in the document.
 */
export const versionNotationVariants = (mentions: readonly VersionMention[]): VersionNotationVariant[] => {
  const usual = usualPrefix(mentions);
  if (usual === undefined) return [];
  const prefixed = mentions.filter((mention) => mention.form !== "short" && mention.form !== usual);
  return [...prefixed, ...shortSlips(mentions, usual)]
    .filter((mention) => usualNearby(mentions, mention, usual))
    .toSorted((left, right) => left.offset - right.offset)
    .map((mention) => ({ offset: mention.offset, written: mention.written, usual: spelled(mention.full, usual) }));
};
