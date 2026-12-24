import type { Atom } from "./atom.ts";
import { identity } from "./match.ts";
import { isSure, STEM_KEYS } from "./unit-exchange.ts";
import { measureKey } from "./unit-pairs.ts";

/**
 * What makes two facts the same when only whether a fact is stated counts. A Markdown heading's key is only its level,
 * so the level alone would let any heading at that level stand for a cut one; its wording is part of it here, as it is
 * when facts are counted, where headings first pair by wording.
 */
const statedIdentity = (atom: Atom): string => (atom.kind === "heading" ? `${identity(atom)}\u0000${atom.text}` : identity(atom));

const sureUnit = (atom: Atom): string | undefined => (isSure(atom) ? atom.counted : undefined);

/**
 * The changes left when facts are compared as sets (--distinct): a fact the other document states at least once is
 * kept, however many times either states it. A summary that repeated the body can be cut without its repeats reading
 * as dropped. A name counts as stated when its spelling is in the other document's text (otherNameText), as when
 * names are counted.
 * A number is no longer stated where the other document gives it only with other units (25000MB, now 25000GB).
 */
export const unstatedChanges = (changes: readonly Atom[], other: readonly Atom[], otherNameText: string): Atom[] => {
  const stated = new Map<string, Set<string | undefined>>();
  other.forEach((atom) => {
    const key = statedIdentity(atom);
    stated.set(key, (stated.get(key) ?? new Set()).add(sureUnit(atom)));
  });
  const measures = new Set(other.map(measureKey));
  const stems = STEM_KEYS.map(([keyOf, keyOfOther]) => ({ keyOf, stated: new Set(other.map(keyOfOther)) }));
  const isStemStated = (atom: Atom): boolean => stems.some(({ keyOf, stated: keys }) => keyOf(atom) !== undefined && keys.has(keyOf(atom)));
  const isStated = (atom: Atom): boolean => {
    const measure = measureKey(atom);
    if ((measure !== undefined && measures.has(measure)) || isStemStated(atom)) return true;
    const units = stated.get(statedIdentity(atom));
    return units !== undefined && (atom.unitless !== true || sureUnit(atom) === undefined || units.has(sureUnit(atom)) || units.has(undefined));
  };
  return changes.filter((atom) => !isStated(atom) && !(atom.kind === "name" && otherNameText.includes(atom.key)));
};
