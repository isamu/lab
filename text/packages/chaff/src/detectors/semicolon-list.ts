import type { Lexicon, Sentence, Token } from "../plugin.ts";
import { bracketsOf, enumeratedItemStarts, firstItemStart, SEPARATOR_GAP, withoutItemSeparators, type LabelBrackets } from "./enumerated-items.ts";
import { largestOf, piecesOf } from "./sentence-pieces.ts";

// A list written inside a sentence whose items end in semicolons ("... shall (i) X; (ii) Y; and (iii) Z"). Each part that
// stands between the cuts is counted on its own.

/** A semicolon that hands over to an item: where it stands and where the item's label opens, in the sentence's text. */
type HandOver = { readonly semicolon: number; readonly label: number };

const handOversIn = (text: string, semicolons: readonly number[], labels: readonly number[]): HandOver[] =>
  semicolons.flatMap((semicolon) => {
    const label = labels.find((start) => start > semicolon && SEPARATOR_GAP.test(text.slice(semicolon + 1, start)));
    return label === undefined ? [] : [{ semicolon, label }];
  });

/** The semicolons outside brackets: one inside ("(cups; plates)") belongs to an aside. */
const outsideBrackets = (text: string, semicolons: readonly number[], brackets: LabelBrackets): number[] => {
  const depthAt = (end: number): number =>
    text
      .slice(0, end)
      .split("")
      .reduce((depth, char) => {
        if (char === brackets.open) return depth + 1;
        return char === brackets.close ? Math.max(depth - 1, 0) : depth;
      }, 0);
  return semicolons.filter((semicolon) => depthAt(semicolon) === 0);
};

/** Where each list's first item opens ("(i)" before "; (ii)"): no semicolon hands over to it, only the words that lead into the list. */
const firstItems = (text: string, handOvers: readonly HandOver[], brackets: LabelBrackets): number[] =>
  handOvers.flatMap(({ label }, at) => firstItemStart(text, brackets, handOvers[at - 1]?.semicolon ?? 0, label) ?? []);

/**
 * Where a sentence holding a numbered list joined by semicolons is cut, besides the semicolons that hand over to an item:
 * before the first item, and at every other semicolon outside brackets ("(ii) Y; unless Z"). `semicolons` and the result
 * are offsets into `text`; a sentence with no such list has no cut.
 */
export const semicolonListCuts = (text: string, semicolons: readonly number[], brackets: LabelBrackets): number[] => {
  const handOvers = handOversIn(text, semicolons, enumeratedItemStarts(text, brackets));
  return handOvers.length === 0 ? [] : [...firstItems(text, handOvers, brackets), ...outsideBrackets(text, semicolons, brackets)];
};

const cutsOf = (sentence: Sentence, marks: ReadonlySet<string>, lexicon: Lexicon): number[] => {
  const brackets = bracketsOf(lexicon);
  if (brackets === undefined) return [];
  const offset = sentence.span.start;
  const semicolons = (sentence.tokens ?? []).filter((token) => marks.has(token.surface)).map((token) => token.span.start - offset);
  return semicolonListCuts(sentence.text, semicolons, brackets).map((cut) => cut + offset);
};

/**
 * The counted tokens of the part that holds the most, the sentence cut at `itemCuts` and at the cuts of its semicolon list.
 * The commas before numbered items, and those `inSeries` names, are set aside when they are most of the sentence's, or of one part's.
 */
export const largestListPart = (
  sentence: Sentence,
  counted: readonly Token[],
  itemCuts: readonly number[],
  marks: ReadonlySet<string>,
  lexicon: Lexicon,
  inSeries?: (token: Token) => boolean,
): readonly Token[] => {
  const parts = piecesOf(withoutItemSeparators(sentence, counted, lexicon, inSeries), [...itemCuts, ...cutsOf(sentence, marks, lexicon)]);
  return largestOf(parts.map((part) => withoutItemSeparators(sentence, part, lexicon, inSeries)));
};
