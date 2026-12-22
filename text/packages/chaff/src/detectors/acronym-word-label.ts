// A label a sentence introduces in quotes as the short form of a word it quotes first: sentences using "SHOULD" are labeled
// "SHLD-X", 「OPTIONAL」の行に「OPTL-X」. The letters come in order from that word, starting with its first letter, so the
// sentence itself says what they stand for. Pure.

const QUOTED = /["“「](?<quoted>[A-Z][A-Z0-9]*)(?:-[A-Z0-9]+)?["”」]/gu;

/** Whether the letters come in order from the word, starting with its first letter, and are shorter than it. */
const drawnFrom = (letters: string, word: string): boolean => {
  if (letters.length < 2 || letters.length >= word.length || letters[0] !== word[0]) return false;
  const rest = Array.from(letters.slice(1));
  return rest.reduce((from, letter) => (from < 0 ? from : word.indexOf(letter, from) + 1 || -1), 1) > 0;
};

const labelsIn = (sentence: string): string[] => {
  const quoted = [...sentence.matchAll(QUOTED)].map((match) => match.groups?.["quoted"] ?? "");
  return quoted.filter((letters, index) => quoted.slice(0, index).some((word) => drawnFrom(letters, word)));
};

/** The letters every sentence introduces as the short form of a word it quotes before them. */
export const quotedWordLabels = (sentences: readonly string[]): ReadonlySet<string> => new Set(sentences.flatMap(labelsIn));
