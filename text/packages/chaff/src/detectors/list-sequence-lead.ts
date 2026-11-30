import { isClause, shapeOf } from "./list-item.ts";
import type { ItemScope } from "./list-sentence.ts";
import type { TokenRange } from "./token-column.ts";

/** The item after and / or without the sequence word that opens it (and then ride / and finally chop). */
const withoutSequenceLead = (scope: ItemScope, item: TokenRange): TokenRange => {
  const lead = scope.sentence.tokens[item.start]?.surface.toLowerCase() ?? "";
  const isSequence = scope.sentence.words.sequence?.has(lead) ?? false;
  return item.end - item.start > 1 && isSequence ? { start: item.start + 1, end: item.end } : item;
};

/**
 * The shape the last item and the item after and / or share, or undefined. A sequence word right after the conjunction
 * marks a step, so the item is read by the word past it (We visited Paris, Rome, and then Berlin). Where the sequence
 * word matches an adverb that opens the last item, the items are adverbs in a row (primarily by stage, secondarily by
 * timebox, and finally by date), unless the words past it take the first item's shape: then the and / or goes on from
 * the first item, past an aside (Take a bus to the station, easily spotted from afar, and then ride), and there is no list.
 */
export const sharedShape = (scope: ItemScope, first: TokenRange, last: TokenRange, afterItem: TokenRange): string | undefined => {
  const shape = shapeOf(scope, last);
  const rest = withoutSequenceLead(scope, afterItem);
  // and then we rested: past the sequence word comes a clause of its own, not an item of the list.
  const past = rest !== afterItem && isClause(scope, rest) ? undefined : shapeOf(scope, rest);
  const asWritten = shapeOf(scope, afterItem);
  if (shape === undefined) return undefined;
  if (asWritten === shape) return past !== asWritten && past === shapeOf(scope, first) ? undefined : shape;
  return past === shape ? shape : undefined;
};
