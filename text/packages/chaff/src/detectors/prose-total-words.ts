import type { ProseDocument } from "../plugin.ts";
import type { TotalWords } from "../structure/prose-total.ts";
import type { ListedCountWords } from "../structure/prose-listed-counts.ts";

const patternsOf = (doc: ProseDocument, id: string, group?: string): string[] =>
  (doc.lexicons[id] ?? []).filter((entry) => group === undefined || entry.group === group).map((entry) => entry.pattern);

/** total-mismatch が文の中の合計と内訳を読む語。言語パッケージの語彙表から取る。 */
export const proseTotalWordsOf = (doc: ProseDocument): TotalWords => ({
  totals: patternsOf(doc, "total-phrase"),
  breakdowns: patternsOf(doc, "breakdown-phrase"),
  discounts: patternsOf(doc, "discount-word"),
  joiners: patternsOf(doc, "breakdown-gap-joiner"),
  leads: patternsOf(doc, "total-breakdown-lead"),
  partials: patternsOf(doc, "breakdown-partial-word"),
  mainOnly: patternsOf(doc, "breakdown-partial-word", "main"),
  backReferences: patternsOf(doc, "total-back-reference"),
  roundedUnits: patternsOf(doc, "rounded-amount-unit"),
  exceptions: patternsOf(doc, "total-phrase-exception"),
});

/** 合計の語のすぐ前に並べた、助数詞の無い数を読む語。counterUnits は足せる助数詞の組。 */
export const listedCountWordsOf = (doc: ProseDocument, counterUnits: readonly string[]): ListedCountWords => ({
  totals: patternsOf(doc, "total-phrase"),
  joiners: patternsOf(doc, "listed-count-joiner"),
  partials: patternsOf(doc, "breakdown-partial-word"),
  counterUnits,
});
