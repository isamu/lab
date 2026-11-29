// A run of titles or names listed after a colon (New books include: The lighthouse keeper, A short history of tea,
// and …): each item, however many words it holds, is one entry of the list, not words the writer built into a sentence.
// Pure.

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’&.-]*/gu;
/** Fewer items in a row than this are a sentence going on after its colon, not a list. */
const MIN_ITEMS = 3;
const ITEM_SEPARATOR = /,\s+(?:and\s+|or\s+)?/u;
const STARTS_UPPER = /^\p{Lu}/u;
const COLON = /:\s+/gu;

const wordCount = (text: string): number => (text.match(WORD) ?? []).length;

/** The items after one colon, up to the first that does not open with a capital. */
const leadingItems = (rest: string): string[] => {
  const items = rest.split(ITEM_SEPARATOR);
  const stop = items.findIndex((item) => !STARTS_UPPER.test(item));
  return stop === -1 ? items : items.slice(0, stop);
};

/** How many words fewer the sentence is when each listed title after a colon counts as one word. */
export const titleSeriesSaving = (text: string): number =>
  [...text.matchAll(COLON)]
    .map((match) => leadingItems(text.slice(match.index + match[0].length)))
    .filter((items) => items.length >= MIN_ITEMS)
    .reduce(
      (most, items) =>
        Math.max(
          most,
          items.reduce((saving, item) => saving + Math.max(0, wordCount(item) - 1), 0),
        ),
      0,
    );
