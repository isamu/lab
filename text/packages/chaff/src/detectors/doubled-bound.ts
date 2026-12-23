// A quantity whose limit is written on both sides ("within 90 days or fewer", "at least another month or more"). Pure: the
// words of each side come from the language's doubled-bound lexicon, grouped by the direction of the limit.
import type { Lexicon, Token } from "../plugin.ts";
import { joinedBySpace } from "./agreement-slip-shape.ts";

type Phrase = readonly string[];
type Words = ReadonlySet<string>;
type Direction = { readonly leads: readonly Phrase[]; readonly tails: readonly Phrase[] };
export type DoubledBound = { readonly offset: number; readonly matched: string };

const DIRECTIONS = ["at-most", "at-least"] as const;
/** The words of a unit between the number and the tail (18 | years of age | or older). */
const MAX_UNIT_WORDS = 3;
const UNIT_POS: ReadonlySet<string> = new Set(["NOUN", "ADJ", "SYM", "ADP"]);
/** What may follow the tail when a unit stands before it. A noun or an adjective there is what "more" counts (at least one lead or more engineers). */
const AFTER_TAIL: ReadonlySet<string> = new Set(["PUNCT", "CCONJ", "SCONJ", "ADP", "AUX", "PART", "DET", "PRON"]);
const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";

const phrasesIn = (lexicon: Lexicon, group: string): Phrase[] =>
  lexicon.filter((entry) => entry.group === group).map((entry) => entry.pattern.toLowerCase().split(/\s+/u));

const wordsIn = (lexicon: Lexicon, group: string): Words => new Set(phrasesIn(lexicon, group).flat());

const directionsOf = (lexicon: Lexicon): Direction[] =>
  DIRECTIONS.map((group) => ({ leads: phrasesIn(lexicon, group), tails: phrasesIn(lexicon, `${group}-tail`) }));

const lengthAt = (tokens: readonly Token[], at: number, phrases: readonly Phrase[]): number =>
  phrases.find((words) => words.every((word, k) => lower(tokens[at + k]) === word))?.length ?? 0;

const endsQuantity = (next: Token | undefined, hasUnit: boolean, openers: Words): boolean =>
  next === undefined || (!openers.has(lower(next)) && (!hasUnit || AFTER_TAIL.has(next.pos)));

/** The index past the tail of the limit that opens at at, or undefined. */
const boundEnd = (tokens: readonly Token[], at: number, { leads, tails }: Direction, one: Words, openers: Words): number | undefined => {
  const numberAt = at + lengthAt(tokens, at, leads);
  const isNumber = tokens[numberAt]?.pos === "NUM";
  if (numberAt === at || !(isNumber || one.has(lower(tokens[numberAt])))) return undefined;
  const unitAt = numberAt + 1;
  const units = tokens.slice(unitAt, unitAt + MAX_UNIT_WORDS + 1).findIndex((token) => !UNIT_POS.has(token.pos));
  if (units === -1 || (units === 0 && !isNumber)) return undefined;
  const tail = lengthAt(tokens, unitAt + units, tails);
  const end = unitAt + units + tail;
  return tail > 0 && endsQuantity(tokens[end], units > 0, openers) ? end : undefined;
};

/** Every quantity of a sentence with the same limit before and after it. */
export const doubledBoundsIn = (source: string, tokens: readonly Token[], lexicon: Lexicon): DoubledBound[] => {
  const directions = directionsOf(lexicon);
  const [one, openers] = [wordsIn(lexicon, "one"), wordsIn(lexicon, "opens-quantity")];
  return tokens.flatMap((token, at) => {
    const end = directions.map((direction) => boundEnd(tokens, at, direction, one, openers)).find((found) => found !== undefined);
    const span = end === undefined ? [] : tokens.slice(at, end);
    const last = span.at(-1);
    if (last === undefined || !joinedBySpace(source, span)) return [];
    return [{ offset: token.span.start, matched: source.slice(token.span.start, last.span.end).replace(/\s+/gu, " ") }];
  });
};
