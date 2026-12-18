// An opening bracket quoted as a character. A 読み替え clause names the words it swaps by quoting them as they stand, and when
// those words start with a bracket, the quotation opens twice and closes once: 「「取締役会」とあるのは「「清算人会」と. Pure.

/**
 * Both sides of one rereading: two quotations in a row that open twice and close once, with only hiragana between them.
 * One such quotation alone is a forgotten closer, so it is not read.
 */
const REREAD_OPENERS = /([「『])\1[^「」『』]+[」』]\p{Script=Hiragana}+\1\1[^「」『』]+[」』](?![」』])/gu;

/** The offsets of the quoted opening brackets (the inner 「 of each 「「). */
export const quotedOpeners = (text: string): ReadonlySet<number> =>
  new Set(
    [...text.matchAll(REREAD_OPENERS)].flatMap((match) => {
      const doubled = `${match[1] ?? ""}${match[1] ?? ""}`;
      return [match.index + 1, match.index + match[0].lastIndexOf(doubled) + 1];
    }),
  );

/** The text with each quoted opening bracket blanked, the length kept. */
export const withoutQuotedOpeners = (text: string): string => {
  const quoted = quotedOpeners(text);
  return quoted.size === 0 ? text : text.replace(/[「『]/gu, (mark, offset: number) => (quoted.has(offset) ? " " : mark));
};
