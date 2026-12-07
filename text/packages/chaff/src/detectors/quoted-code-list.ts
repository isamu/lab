// Codes that a sentence gives their names in a quoted list: ("QN" for North Quay, "QS" for South Quay). Each code is
// defined where it stands, so undefined-acronym does not ask to spell it out. One quoted code alone is not a list and stays
// counted. Pure: the word between a code and its name (for) comes from the language's lexicon code-name-joiner.
import { escapeRegExp } from "../orthography.ts";

type Span = { readonly start: number; readonly end: number };

/** The longest run of capitals read as a code. */
const CODE_LETTERS = 4;
/** A list names two codes or more; one code with a name may be an acronym used once. */
const MIN_CODES = 2;

const codePattern = (joiners: readonly string[]): RegExp =>
  new RegExp(String.raw`["“](?<code>\p{Lu}{1,${String(CODE_LETTERS)}})["”][ \t]+(?:${joiners.map(escapeRegExp).join("|")})[ \t]+\p{Lu}`, "gu");

const codeSpansOfLine = (line: string, offset: number, pattern: RegExp): Span[] => {
  const spans = [...line.matchAll(pattern)].map((match) => {
    const start = offset + match.index + 1;
    return { start, end: start + (match.groups?.["code"] ?? "").length };
  });
  return spans.length >= MIN_CODES ? spans : [];
};

/** joiners: the words between a quoted code and the name it stands for (code-name-joiner). */
export const quotedCodeListSpans = (source: string, joiners: readonly string[]): Span[] => {
  if (joiners.length === 0) return [];
  const pattern = codePattern(joiners);
  return source.split("\n").reduce<{ spans: Span[]; start: number }>(
    (acc, line) => {
      acc.spans.push(...codeSpansOfLine(line, acc.start, pattern));
      acc.start += line.length + 1;
      return acc;
    },
    { spans: [], start: 0 },
  ).spans;
};
