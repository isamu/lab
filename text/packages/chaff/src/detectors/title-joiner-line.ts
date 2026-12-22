// A title set in capitals over several lines may keep a small word on a line of its own (CHARTER / OF / THE QUAY PORT
// VILLAGE). That word is part of the title, not an acronym. Pure: the small words come from the language's lexicon
// name-joiner.

type Span = { readonly start: number; readonly end: number };
type Line = { readonly text: string; readonly start: number };

const HAS_LETTER = /\p{L}/u;
const HAS_SMALL_LETTER = /\p{Ll}/u;

const linesOf = (source: string): Line[] =>
  source.split("\n").reduce<Line[]>((lines, text) => {
    const previous = lines.at(-1);
    lines.push({ text, start: previous === undefined ? 0 : previous.start + previous.text.length + 1 });
    return lines;
  }, []);

const isBlank = (line: Line): boolean => line.text.trim() === "";

/** A line of the title: letters, none of them small. */
const isCapitalLine = (line: Line | undefined): boolean => line !== undefined && HAS_LETTER.test(line.text) && !HAS_SMALL_LETTER.test(line.text);

/** The small words alone on their line, between two lines of a title in capitals (blank lines may stand between). */
export const titleJoinerLineSpans = (source: string, joiners: readonly string[]): Span[] => {
  const capitals = new Set(joiners.map((joiner) => joiner.toUpperCase()));
  const lines = linesOf(source).filter((line) => !isBlank(line));
  return lines.flatMap((line, index) => {
    const word = line.text.trim();
    if (!capitals.has(word) || !isCapitalLine(lines[index - 1]) || !isCapitalLine(lines[index + 1])) return [];
    const start = line.start + line.text.indexOf(word);
    return [{ start, end: start + word.length }];
  });
};
