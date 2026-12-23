import type { Atom, Extraction } from "./atom.ts";
import { withLowerFirst } from "./proper-nouns.ts";

/**
 * The changes left once a common word that only opened a sentence is set aside: "Rinse your bike" rewritten as "then
 * rinse your bike". The other document writing the word in lower case is what shows it. How the word looks is not
 * enough: Amazon, Grace and August are words too, and a name dropped must be reported. A word this document also
 * capitalises elsewhere is a name here.
 */
export const withoutOpenedWords = (changes: readonly Atom[], own: Extraction, other: Extraction): Atom[] => {
  const named = new Set(own.atoms.filter((atom) => atom.kind === "name" && atom.opens !== true).map((atom) => atom.text));
  return changes.filter((atom) => atom.opens !== true || named.has(atom.text) || !other.lowerCase.has(withLowerFirst(atom.text)));
};
