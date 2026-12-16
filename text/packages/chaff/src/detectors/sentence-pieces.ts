import type { Sentence, Token } from "../plugin.ts";

/** The counted tokens of a sentence's largest piece, the sentence cut before each offset of `cuts`. */
export const largestPiece = (counted: readonly Token[], cuts: readonly number[]): readonly Token[] => {
  const pieceOf = (token: Token): number => cuts.filter((start) => start <= token.span.start).length;
  const pieces = counted.reduce((byPiece, token) => byPiece.set(pieceOf(token), [...(byPiece.get(pieceOf(token)) ?? []), token]), new Map<number, Token[]>());
  return [...pieces.values()].reduce<readonly Token[]>((largest, piece) => (piece.length > largest.length ? piece : largest), []);
};

/**
 * Where a semicolon hands over to the next item of a list written inside the sentence, the item opening with one of
 * `openings` (an enumerator, a quoted term being defined). A semicolon before anything else (a proviso) joins prose.
 */
export const itemSemicolons = (sentence: Sentence, marks: ReadonlySet<string>, openings: readonly RegExp[]): number[] =>
  (sentence.tokens ?? []).flatMap((token) => {
    if (!marks.has(token.surface)) return [];
    const after = sentence.text.slice(token.span.end - sentence.span.start).trimStart();
    return openings.some((opening) => opening.test(after)) ? [token.span.start] : [];
  });
