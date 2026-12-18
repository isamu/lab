// A cited title: 「…」 with its date and address right after it (「“「A」がB”「C」前に報告書」2024年1月11日，<https://…>). The quotes inside
// are the title's own, and whoever cites it cannot take them out. Pure.
import { quotedSpans } from "./quoted-span.ts";

const DATE_AND_ADDRESS = /^[\s，、,]*[0-9０-９]{4}年[0-9０-９]{1,2}月[0-9０-９]{1,2}日[\s，、,]*[<＜]?https?:\/\//u;

/** The longest date with its separators and the head of an address; only this much after a title is read. */
const REACH = 40;

/**
 * The text with the inside of each cited title blanked, so a measure of the sentence's own brackets skips it. `written` is the
 * same span of the source: a sentence's text has its addresses blanked already.
 */
export const withoutCitedTitles = (text: string, written: string = text): string => {
  if (written.length !== text.length) return text;
  const units = text.split("");
  quotedSpans(text)
    .filter((span) => DATE_AND_ADDRESS.test(written.slice(span.end + 1, span.end + 1 + REACH)))
    .forEach((span) => units.fill(" ", span.start, span.end));
  return units.join("");
};
