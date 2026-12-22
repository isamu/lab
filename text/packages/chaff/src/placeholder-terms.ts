// undefined-term: a placeholder ({usage}) in a naming pattern that the document's table of placeholders does not list. A
// document that lists its placeholders in a table (`{env}`, `{product}`, `{usage}`) defines them there; another one used
// in its patterns ({use}) is either a slip for a listed one or a placeholder never explained. Pure.

/** A placeholder: a lower-case name in braces, not part of ${…} or {{…}}. */
const PLACEHOLDER = /(?<![${])\{([a-z][a-z\d_]*)\}(?!\})/gu;
/** A table cell that is one placeholder, in code marks or not: | `{env}` |. */
const LISTED_CELL = /\|\s*`?\{([a-z][a-z\d_]*)\}`?\s*(?=\|)/gu;
/** A placeholder explained in a sentence: one in code marks in a line that is not a table row or a pattern. */
const EXPLAINED = /`\{([a-z][a-z\d_]*)\}`/gu;
const TABLE_ROW = /^\s*\|/u;
const LINES = /[^\n]+/gu;

/** A table of placeholders lists at least this many. */
const MIN_LISTED = 2;
/** A placeholder used this often is part of the document's vocabulary, and its absence from the table is a gap. */
const MIN_USES = 2;
/** The shortest name read as a shortened form of another ({use} of {usage}). */
const MIN_STEM = 3;

export type PlaceholderUse = { readonly offset: number; readonly term: string };

const namesIn = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].flatMap((match) => (match[1] === undefined ? [] : [match[1]]));

const listedIn = (source: string): ReadonlySet<string> => new Set([...source.matchAll(LINES)].flatMap((line) => namesIn(`${line[0]}|`, LISTED_CELL)));

const FENCE = /^\s*(?:`{3}|~{3})/u;

/** The lines outside code fences and tables: the document's sentences. */
const sentenceLines = (source: string): string[] =>
  [...source.matchAll(LINES)]
    .reduce<{ readonly inCode: boolean; readonly lines: readonly string[] }>(
      (state, line) => {
        if (FENCE.test(line[0])) return { inCode: !state.inCode, lines: state.lines };
        return state.inCode || TABLE_ROW.test(line[0]) ? state : { inCode: false, lines: [...state.lines, line[0]] };
      },
      { inCode: false, lines: [] },
    )
    .lines.slice();

const explainedIn = (source: string): ReadonlySet<string> => new Set(sentenceLines(source).flatMap((line) => namesIn(line, EXPLAINED)));

/**
 * A shortened form of another name, whose start it is up to its own last letter ({use} of {usage}, {env} of {environment}),
 * or the other's last part ({service} of {aws_service}).
 */
const isVariantOf = (name: string, other: string): boolean =>
  other.length > name.length && name.length >= MIN_STEM && (other.startsWith(name.slice(0, -1)) || other.endsWith(`_${name}`));

/**
 * The first use of each placeholder that a document with a table of placeholders neither lists nor explains in a sentence,
 * when it is used more than once or is a variant of another placeholder. A placeholder written once and plain in its pattern
 * ({yyyy}, {serial}) explains itself.
 */
export const unlistedPlaceholders = (source: string): PlaceholderUse[] => {
  const listed = listedIn(source);
  if (listed.size < MIN_LISTED) return [];
  const explained = explainedIn(source);
  const uses = [...source.matchAll(PLACEHOLDER)].flatMap((match) => (match[1] === undefined ? [] : [{ offset: match.index, term: `{${match[1]}}` }]));
  const counts = uses.reduce((found, use) => found.set(use.term, (found.get(use.term) ?? 0) + 1), new Map<string, number>());
  const names = [...counts.keys()].map((term) => term.slice(1, -1));
  const isGap = (name: string): boolean =>
    !listed.has(name) && !explained.has(name) && ((counts.get(`{${name}}`) ?? 0) >= MIN_USES || names.some((other) => isVariantOf(name, other)));
  return uses.filter((use, index) => isGap(use.term.slice(1, -1)) && uses.findIndex((other) => other.term === use.term) === index);
};
