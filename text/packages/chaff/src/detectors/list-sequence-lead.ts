import { shapeOf } from "./list-item.ts";
import type { ItemScope } from "./list-sentence.ts";
import type { TokenRange } from "./token-column.ts";

/**
 * and / or のすぐ後ろの順番の語（and then ride / and finally chop）を外した項目。順番の語は項目の形ではなく手順の印で、形はその後ろの語で見る。
 * Wash, peel, and then chop は動詞の 3 つ。to X, easily spotted ..., and then ride は副詞どうしが偶然揃っただけで並びではない。
 */
const withoutSequenceLead = (scope: ItemScope, item: TokenRange): TokenRange => {
  const lead = scope.sentence.tokens[item.start]?.surface.toLowerCase() ?? "";
  const isSequence = scope.sentence.words.sequence?.has(lead) ?? false;
  return item.end - item.start > 1 && isSequence ? { start: item.start + 1, end: item.end } : item;
};

/** 最後の項目と and / or の後ろの項目が同じ形なら、その形。違えば undefined。 */
export const sharedShape = (scope: ItemScope, last: TokenRange, afterItem: TokenRange): string | undefined => {
  const shape = shapeOf(scope, last);
  return shape !== undefined && shape === shapeOf(scope, withoutSequenceLead(scope, afterItem)) ? shape : undefined;
};
