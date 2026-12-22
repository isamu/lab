// The acronyms of a list about abbreviations themselves: the items under a lead line that talks about abbreviations
// (… the following abbreviations need no explanation: / - BBC / - CCTV), or an item that does (- qualification
// abbreviations, like BA or GCSE). The document names them as abbreviations its readers are to know, as a style guide does, so
// undefined-acronym reads them as known throughout. Pure: the nouns come from the abbreviation-noun lexicon.
import { mentionsAbbreviation } from "./acronym-mention.ts";

type Line = { readonly text: string; readonly start: number };

const LINE = /^.*$/gmu;
const LISTED_ACRONYM = /(?<![\p{L}\p{N}_&])[A-Z][A-Z&]*[A-Z](?![\p{L}\p{N}_&])/gu;
const ITEM = /^[ \t]*(?:[-*+•]|\d{1,3}[.)])[ \t]+\S/u;
/** A row of a two-column table, also an item: the letters, a gap of two spaces or a tab, the name (QPV      Quay Port Village). */
const ROW = /^[ \t]*[A-Z][A-Z\d&-]*(?: {2,}|\t)\S/u;
/** A line that goes on inside the item above it: indented, and not an item of its own. */
const CONTINUATION = /^[ \t]+\S/u;
/** A lead line introduces the list after it, closing with a colon. */
const LEAD_END = /[:：][ \t]*$/u;

type List = { readonly lead: string; readonly items: Line[] };

const linesOf = (source: string): Line[] => [...source.matchAll(LINE)].map((match) => ({ text: match[0], start: match.index }));

/** The lists of the text, each with the last written line before it. Blank lines may stand between the items of one list. */
const listsOf = (lines: readonly Line[]): List[] =>
  lines.reduce<{ lists: List[]; lead: string; open: boolean }>(
    (scan, line) => {
      if (line.text.trim() === "") return scan;
      const current = scan.lists.at(-1);
      if (ITEM.test(line.text) || ROW.test(line.text)) {
        if (scan.open && current !== undefined) current.items.push(line);
        else scan.lists.push({ lead: scan.lead, items: [line] });
        return { ...scan, open: true };
      }
      if (scan.open && CONTINUATION.test(line.text) && current !== undefined) {
        current.items.push(line);
        return scan;
      }
      return { lists: scan.lists, lead: line.text, open: false };
    },
    { lists: [], lead: "", open: false },
  ).lists;

/** The items naming abbreviations: every item under a lead line about them, or an item that itself talks about them. */
const abbreviationItems = (list: List, mentions: readonly string[]): Line[] =>
  LEAD_END.test(list.lead) && mentionsAbbreviation(list.lead, mentions) ? list.items : list.items.filter((item) => mentionsAbbreviation(item.text, mentions));

/** The acronyms written in the items of the lists about abbreviations. */
export const abbreviationListAcronyms = (source: string, mentions: readonly string[]): ReadonlySet<string> =>
  new Set(
    mentions.length === 0
      ? []
      : listsOf(linesOf(source))
          .flatMap((list) => abbreviationItems(list, mentions))
          .flatMap((item) => item.text.match(LISTED_ACRONYM) ?? []),
  );
