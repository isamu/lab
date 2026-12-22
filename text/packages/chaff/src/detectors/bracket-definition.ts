// max-kanji-continuous: a run the writer defines in the bracket right after it (電磁的記録印刷書面（…書面をいいます。）) is a term
// the document sets as one name. Pure.

const OPENING = new Set(["（", "("]);
const DEPTH_CHANGE = new Map([
  ["（", 1],
  ["(", 1],
  ["）", -1],
  [")", -1],
]);
const SENTENCE_END = /[。．]/u;

/** The text inside the bracket that opens text, up to its matching close; undefined when text opens no bracket or it never closes. */
const openingBracket = (text: string): string | undefined => {
  const chars = [...text];
  if (!OPENING.has(chars[0] ?? "")) return undefined;
  const close = chars.reduce<{ depth: number; at: number }>(
    (state, char, index) => {
      if (state.at >= 0) return state;
      const depth = state.depth + (DEPTH_CHANGE.get(char) ?? 0);
      return { depth, at: depth === 0 ? index : -1 };
    },
    { depth: 0, at: -1 },
  ).at;
  return close < 0 ? undefined : chars.slice(1, close).join("");
};

/** The first sentence of text, cut at a sentence end outside any inner bracket. */
const firstSentence = (text: string): string => {
  const chars = [...text];
  const end = chars.reduce<{ depth: number; at: number }>(
    (state, char, index) => {
      if (state.at >= 0) return state;
      const depth = state.depth + (DEPTH_CHANGE.get(char) ?? 0);
      return { depth, at: depth === 0 && SENTENCE_END.test(char) ? index : -1 };
    },
    { depth: 0, at: -1 },
  ).at;
  return chars.slice(0, end < 0 ? chars.length : end).join("");
};

/** Whether text (what follows a run) opens with a bracket whose first sentence ends in a definition's words (をいう). */
export const definesInBracket = (text: string, statements: readonly string[]): boolean => {
  const inside = openingBracket(text);
  if (inside === undefined) return false;
  const sentence = firstSentence(inside).trim();
  return statements.some((statement) => sentence.endsWith(statement));
};
