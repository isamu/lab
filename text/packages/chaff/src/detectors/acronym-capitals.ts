// A word whose inner capitals spell out an acronym in the bracket after it: "axle (Axis-guided eXperience ELicitation)".
// The writer capitalised those letters on purpose to show where the acronym comes from; the word is not a variant of the
// same word written plainly elsewhere. The bracket may also hold the acronym: "Astrophysics with MachinE Learning Simulations
// (CAMELS)". Pure.

const INNER_CAPITAL = /^.\p{Ll}*\p{Lu}/u;
const ACRONYM_BEFORE = /(?:^|[^\p{L}])(\p{L}{2,8})\s*\($/u;
const CAPITAL = /\p{Lu}/gu;

const sortedLetters = (letters: string): string => [...letters.toLowerCase()].toSorted((left, right) => left.localeCompare(right)).join("");

/** The bracket that holds `offset` on its line: where it opens, and its text up to the closing bracket. */
const bracketAround = (source: string, offset: number): { readonly open: number; readonly text: string } | undefined => {
  const lineStart = source.lastIndexOf("\n", offset - 1) + 1;
  const open = source.lastIndexOf("(", offset);
  const close = source.indexOf(")", offset);
  if (open < lineStart || close === -1 || source.slice(open + 1, offset).includes(")") || source.slice(open, close).includes("\n")) return undefined;
  return { open, text: source.slice(open + 1, close) };
};

/** The bracket after a name that holds its acronym, and how far on the line it is looked for. */
const ACRONYM_AFTER = /^[^()\n]*\((\p{Lu}{3,12})\)/u;
const NAME_REACH = 120;

/** Whether the capitals from some word on, this word's among them, spell in order the acronym in the next bracket. */
const spellsNextBracket = (source: string, offset: number, word: string): boolean => {
  const acronym = ACRONYM_AFTER.exec(source.slice(offset, offset + NAME_REACH))?.[1];
  if (acronym === undefined) return false;
  const capitalsBefore = (source.slice(source.lastIndexOf("\n", offset - 1) + 1, offset).match(CAPITAL) ?? []).join("");
  const capitalsFrom = (source.slice(offset, source.indexOf("(", offset)).match(CAPITAL) ?? []).join("");
  const capitalsOfWord = word.match(CAPITAL)?.length ?? 0;
  return (capitalsBefore + capitalsFrom).endsWith(acronym) && capitalsFrom.length <= acronym.length && capitalsOfWord <= capitalsFrom.length;
};

/**
 * Whether the word at `offset` has a capital past its first letter and sits in a bracket right after a short word whose
 * letters are the bracket's capitals (axle and Axis-guided eXperience ELicitation: a, x, e, l), or is part of the name
 * whose capitals the next bracket joins into an acronym.
 */
export const spellsAcronym = (source: string, offset: number, word: string): boolean => {
  if (!INNER_CAPITAL.test(word)) return false;
  if (spellsNextBracket(source, offset, word)) return true;
  const bracket = bracketAround(source, offset);
  if (bracket === undefined) return false;
  const acronym = ACRONYM_BEFORE.exec(source.slice(Math.max(0, bracket.open - 12), bracket.open + 1))?.[1];
  return acronym !== undefined && sortedLetters(acronym) === sortedLetters((bracket.text.match(CAPITAL) ?? []).join(""));
};
