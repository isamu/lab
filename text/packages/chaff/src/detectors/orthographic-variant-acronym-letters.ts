// The capitals of an acronym's letters picked out across the words of its expansion (AltoCumulus CAStellanus for ACCAS): they
// mark where the acronym comes from, and are not a spelling of the word (Altocumulus). So are capitals picked out inside one
// word (cOAlition for OA).

const LETTERS = /\p{L}+/gu;
const CAPITAL = /\p{Lu}/gu;
/** Only spaces (a line break too) or a hyphen between two words of one expansion. */
const JOINER = /^(?:\s+|-)$/u;
/** Two capitals or more opening a word in small letters (CAStellanus): letters picked out, which a name in camel case (CloudStack) does not do. */
const PICKED_OUT = /^\p{Lu}{2,}\p{Ll}/u;
const MIN_ACRONYM = 3;
const MIN_WORD_CAPITALS = 2;

type Word = { readonly text: string; readonly start: number; readonly end: number };

const capitalsOf = (word: string): string => (word.match(CAPITAL) ?? []).join("");

const startsCapital = (word: string): boolean => /^\p{Lu}/u.test(word);

/** The words next to each other around the word at `index`, each starting with a capital, with only a space or a hyphen between. */
const capitalisedRun = (words: readonly Word[], text: string, index: number): readonly Word[] => {
  const joined = (left: number): boolean => {
    const [head, tail] = [words[left], words[left + 1]];
    return head !== undefined && tail !== undefined && startsCapital(head.text) && startsCapital(tail.text) && JOINER.test(text.slice(head.end, tail.start));
  };
  const firstOf = (at: number): number => (at > 0 && joined(at - 1) ? firstOf(at - 1) : at);
  const lastOf = (at: number): number => (joined(at) ? lastOf(at + 1) : at);
  return words.slice(firstOf(index), lastOf(index) + 1);
};

/** The stretches of two words or more of a run that hold the word at `at`, by where they start and end. */
const stretchesAround = (length: number, at: number): { readonly first: number; readonly last: number }[] =>
  Array.from({ length: at + 1 }, (_, first) => first).flatMap((first) =>
    Array.from({ length: length - at }, (_, extra) => ({ first, last: at + extra })).filter(({ last }) => last > first),
  );

/**
 * Whether the word at start..end in text, with two or more capitals, stands among the words of an expansion whose capitals
 * spell one of the document's acronyms (AltoCumulus CAStellanus, ACCAS), one of them opening with two capitals or more. Two
 * words at least: one word alone is a name (HBase), and so is a name in camel case after another word (Apache CloudStack, ACS).
 */
export const spellsAcronymByCapitals = (text: string, start: number, end: number, acronyms: ReadonlySet<string>): boolean => {
  const words: Word[] = [...text.matchAll(LETTERS)].map((match) => ({ text: match[0], start: match.index, end: match.index + match[0].length }));
  const index = words.findIndex((word) => word.start <= start && end <= word.end);
  const word = words[index];
  if (word === undefined || capitalsOf(word.text).length < MIN_WORD_CAPITALS) return false;
  const run = capitalisedRun(words, text, index);
  return stretchesAround(run.length, run.indexOf(word)).some(({ first, last }) => {
    const stretch = run.slice(first, last + 1);
    const capitals = capitalsOf(stretch.map((part) => part.text).join(""));
    return capitals.length >= MIN_ACRONYM && acronyms.has(capitals) && stretch.some((part) => PICKED_OUT.test(part.text));
  });
};

/** Small letters, then two capitals or more, then small letters (cOAlition): capitals picked out inside one word. */
const PICKED_INSIDE = /^\p{Ll}+(\p{Lu}{2,})\p{Ll}/u;

/**
 * Whether a word picks out one of the document's acronyms inside it (cOAlition, OA): a coinage of its owner's, not a spelling of
 * the plain word (Coalition for Responsible Sharing, another body's name). A capital alone inside (iPhone, eBay) is no acronym.
 */
export const picksAcronymInside = (word: string, acronyms: ReadonlySet<string>): boolean => {
  const capitals = PICKED_INSIDE.exec(word)?.[1];
  return capitals !== undefined && acronyms.has(capitals);
};
