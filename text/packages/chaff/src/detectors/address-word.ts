// Whether a word is part of an address or a file name rather than a word of the sentence. Pure.

/** A word joined to a dot, an at sign or a slash is part of an address or a file name (github.com, user@example), spelled as it must be. */
const ADDRESS_NEIGHBOUR = /[.@/\\_]/u;
const WORD_CHAR = /\w/u;

/** An at sign or a dot spelled out in brackets to hide an address from robots (help[at]github[dot]com, help (at) github (dot) com). */
const SPELLED_MARK_AFTER = /^ ?[[({](?:at|dot)[\])}]/iu;
const SPELLED_MARK_BEFORE = /[[({](?:at|dot)[\])}] ?$/iu;

const isBesideSpelledMark = (text: string, start: number, end: number): boolean =>
  SPELLED_MARK_BEFORE.test(text.slice(Math.max(0, start - 6), start)) || SPELLED_MARK_AFTER.test(text.slice(end, end + 6));

/** Whether text[start, end) is joined to an address mark before it, or to one followed by more of the address after it. */
export const isPartOfAddress = (text: string, start: number, end: number): boolean =>
  ADDRESS_NEIGHBOUR.test(text.charAt(start - 1)) ||
  (ADDRESS_NEIGHBOUR.test(text.charAt(end)) && WORD_CHAR.test(text.charAt(end + 1))) ||
  isBesideSpelledMark(text, start, end);
