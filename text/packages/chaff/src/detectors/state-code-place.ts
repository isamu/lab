// A US state's postal code naming a place after a preposition (landfall in TX), in a document that writes states as
// postal codes after its places (Springfield, IL). Where the document never does so, the letters stay counted: TX alone
// could be anything. Pure: the states and the prepositions come from the lexicons us-state-code and place-preposition.
import { escapeRegExp } from "../orthography.ts";

type Span = { readonly start: number; readonly end: number };

const oneOf = (words: readonly string[]): string => `(?:${words.map(escapeRegExp).join("|")})`;
/** What may follow a state: the end of a line, a mark, or a lower-case word; not digits or capitals (in TX 75001, in CA Team). */
const STATE_END = String.raw`(?=[ \t]*(?:\r?\n|$)|[,.;:)\]!?]|\s+\p{Ll})`;

export const placedStateSpans = (source: string, states: readonly string[], prepositions: readonly string[]): Span[] => {
  if (states.length === 0 || prepositions.length === 0) return [];
  const afterPlace = new RegExp(String.raw`\p{Lu}\p{Ll}[\p{L}'’.-]*,\s+${oneOf(states)}${STATE_END}`, "u");
  if (!afterPlace.test(source)) return [];
  const afterPreposition = new RegExp(String.raw`(?<=(?<![\p{L}\p{N}_])${oneOf(prepositions)}[ \t]+)${oneOf(states)}${STATE_END}`, "gu");
  return [...source.matchAll(afterPreposition)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
};
