// Words read by their letters though they are not all capitals: an initialism with a short tail (UUIDv7, SIAv2), a letter
// on its own (an n-1 cluster), the name of an enzyme no one can say as a word (MstII). Pure.

const INITIALISM_WITH_TAIL = /^(\p{Lu}{3,})\p{Ll}{1,2}$/u;

/** The capitals of an initialism with a tail of one or two small letters (UUID of UUIDv), else undefined. */
export const initialismHead = (word: string): string | undefined => INITIALISM_WITH_TAIL.exec(word)?.[1];

/** A small letter standing as a word: a variable, said by the letter's name. */
export const isLoneLetter = (word: string): boolean => /^\p{Ll}$/u.test(word);

/** A capital consonant, a small one and one or two more letters, then a roman numeral: MstII, NruI. */
const ENZYME_NAME = /^[B-DF-HJ-NP-TV-Z][b-df-hj-np-tv-xz]\p{Ll}{1,2}\p{Lu}?[IVX]+$/u;

/** Whether a word opens with consonants and ends in a roman numeral, so that some read its first letter by name. */
export const isSaidEitherWay = (word: string): boolean => ENZYME_NAME.test(word);
