import type { Atom } from "./atom.ts";
import { identity } from "./match.ts";
import { isReadUnit, isSure, STEM_KEYS, stemOf } from "./unit-exchange.ts";
import { BREAK_PAIRINGS } from "./unit-break.ts";
import { measureKey } from "./unit-pairs.ts";

/**
 * What makes two facts the same when only whether a fact is stated counts. A Markdown heading's key is only its level,
 * so the level alone would let any heading at that level stand for a cut one; its wording is part of it here, as it is
 * when facts are counted, where headings first pair by wording.
 */
const statedIdentity = (atom: Atom): string => (atom.kind === "heading" ? `${identity(atom)}\u0000${atom.text}` : identity(atom));

/** The value and the start of a unit the structure reader took. */
const readStem = (atom: Atom): string | undefined => {
  const stem = isReadUnit(atom) ? stemOf(atom) : undefined;
  return stem === undefined ? undefined : `${atom.value ?? ""}\u0000${stem}`;
};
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
  // 5キロワット時 is not the 5kW of a document that also has 5キロワット.
  const readStems = new Set(other.map(readStem));
  const isStemStated = (atom: Atom): boolean =>
    (readStem(atom) === undefined || !readStems.has(readStem(atom))) &&
    stems.some(({ keyOf, stated: keys }) => keyOf(atom) !== undefined && keys.has(keyOf(atom)));
  const overBreaks = BREAK_PAIRINGS.map(({ own, others }) => ({ others, stated: new Set(other.map(own)) }));
  const isStatedOverBreak = (atom: Atom): boolean => overBreaks.some(({ others, stated: keys }) => others(atom).some((key) => keys.has(key)));
  const isStated = (atom: Atom): boolean => {
    const measure = measureKey(atom);
    if ((measure !== undefined && measures.has(measure)) || isStemStated(atom) || isStatedOverBreak(atom)) return true;
    const units = stated.get(statedIdentity(atom));
    return units !== undefined && (atom.unitless !== true || sureUnit(atom) === undefined || units.has(sureUnit(atom)) || units.has(undefined));
  };
  return changes.filter((atom) => !isStated(atom) && !(atom.kind === "name" && otherNameText.includes(atom.key)));
};
