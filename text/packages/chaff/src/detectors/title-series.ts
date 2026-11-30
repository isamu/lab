// A run of titles written in sentence case after a colon (New books include: The lighthouse keeper, A short history of
// tea, and …), the way a catalogue writes them: each title, however many words it holds, is one entry of the list, not
// words the writer built into a sentence. Names in title case (Agua Caliente Band of Cahuilla Indians, …) are the
// writer's own long sentence and stay counted. Pure.

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’&.-]*/gu;
/** Fewer titles in a row than this are a sentence going on after its colon, not a list. */
const MIN_ITEMS = 3;
const ITEM_SEPARATOR = /,\s+(?:and\s+|or\s+)?/u;
const STARTS_UPPER = /^\p{Lu}/u;
/** A lower-case word this long is a content word (bridge, story), not one a title-case name keeps small (of, and, the). */
const CONTENT_WORD_LENGTH = 4;
const COLON = /:\s+/gu;

const wordsOf = (text: string): string[] => text.match(WORD) ?? [];

/** A title in sentence case: a capital first word, and a content word after it in lower case. */
const isSentenceCaseTitle = (item: string): boolean =>
  STARTS_UPPER.test(item) &&
  wordsOf(item)
    .slice(1)
    .some((word) => word.length >= CONTENT_WORD_LENGTH && /^\p{Ll}/u.test(word));

/** The titles after one colon, up to the first item that is not one. */
const leadingTitles = (rest: string): string[] => {
  const items = rest.split(ITEM_SEPARATOR);
  const stop = items.findIndex((item) => !isSentenceCaseTitle(item));
  return stop === -1 ? items : items.slice(0, stop);
};

const savingOf = (titles: readonly string[]): number => titles.reduce((saving, title) => saving + Math.max(0, wordsOf(title).length - 1), 0);

/** How many words fewer the sentence is when each title listed after a colon counts as one word. */
export const titleSeriesSaving = (text: string): number =>
  [...text.matchAll(COLON)]
    .map((match) => leadingTitles(text.slice(match.index + match[0].length)))
    .filter((titles) => titles.length >= MIN_ITEMS)
    .reduce((most, titles) => Math.max(most, savingOf(titles)), 0);
