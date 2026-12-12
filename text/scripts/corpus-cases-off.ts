// Which open chaff-corpus false positives a document's genre already settles by turning their rule off. The corpus runs
// chaff with the measured offs ignored (so `yarn rules:precision` keeps seeing the verdicts an off is measured from), so
// those false positives stay in expected/ for good; chaff as a user runs it on that genre does not give them, so nothing
// is left to do in lab and they are left out of the issues. A miss stays: finding it means turning the rule back on.
// Pure; corpus-cases.ts reads the genres and the rule files.
import type { CorpusCase } from "./corpus-cases-plan.ts";
import type { PresetLevels } from "../packages/chaff/src/genre-parse.ts";

type OffInGenre = NonNullable<CorpusCase["offInGenre"]>;

/** The rules a genre's preset turns off, with the rule files' off_for merged in. */
export const offRulesOf = (levels: PresetLevels): ReadonlySet<string> =>
  new Set(
    Object.entries(levels)
      .filter(([, level]) => level === "off")
      .map(([rule]) => rule),
  );

/** The case with the false positives on a rule its genre turns off left out, counted. */
export const withoutOffInGenre = (corpusCase: CorpusCase, genre: string | undefined, offRules: ReadonlySet<string>): CorpusCase => {
  if (genre === undefined) return corpusCase;
  const isOff = (entry: CorpusCase["entries"][number]): boolean => entry.verdict === "false-positive" && offRules.has(entry.rule);
  const entries = corpusCase.entries.filter(isOff).length;
  return entries === 0 ? corpusCase : { ...corpusCase, entries: corpusCase.entries.filter((entry) => !isOff(entry)), offInGenre: { genre, entries } };
};

/** The sentence that opens the body's closing paragraph when entries were left out, or nothing. */
export const offInGenreNote = (offInGenre: OffInGenre | undefined): string => {
  if (offInGenre === undefined) return "";
  const { genre, entries } = offInGenre;
  const count = entries === 1 ? "1 false positive is" : `${String(entries)} false positives are`;
  return `${count} left out: chaff does not give them, since genre \`${genre}\` turns their rule off (the corpus keeps them: it runs chaff with the measured offs ignored, to measure the offs from them). `;
};

/** The closing comment when every entry left is a false positive on a rule the document's genre turns off. */
export const offInGenreComment = (id: string, genre: string): string =>
  `Every \`false-positive\` entry left in expected/${id}.yaml is on a rule genre \`${genre}\` turns off, so chaff does not ` +
  "give it on that genre and nothing is left to do in lab. The corpus keeps them as judged: it runs chaff with the measured " +
  "offs ignored, to measure the offs from them. The issue reopens if the rule is turned back on for the genre.";
