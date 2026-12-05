// The respelling written after a word that says how to pronounce a term ("ACCAS (usually pronounced ACK-kis)"). Its capitals
// mark the stressed syllable, not an acronym. Pure; the marker words come from the pronunciation-marker lexicon.
import { escapeRegExp } from "../orthography.ts";

type Span = { readonly start: number; readonly end: number };

/** One respelling: syllables of letters joined by hyphens (ACK-kis, kum-YOO-luss), after optional quotes or a colon. */
const RESPELLING = String.raw`(?<respelling>\p{L}+(?:[-‐]\p{L}+)*)(?![\p{L}\p{N}_&])`;

/** A respelling with no capital has nothing to take out of the acronyms (pronounced as …). */
const CAPITAL = /\p{Lu}/u;

/** The spans of the respellings right after a marker word, matched without regard to case. */
export const pronunciationSpans = (text: string, markers: readonly string[]): Span[] => {
  if (markers.length === 0) return [];
  const marker = String.raw`(?<![\p{L}\p{N}_])(?:${markers.map(escapeRegExp).join("|")})`;
  const pattern = new RegExp(String.raw`${marker}[ \t]*:?[ \t]*["“‘'/]?${RESPELLING}`, "giu");
  return [...text.matchAll(pattern)].flatMap((match) => {
    const respelling = match.groups?.["respelling"] ?? "";
    const end = match.index + match[0].length;
    return CAPITAL.test(respelling) ? [{ start: end - respelling.length, end }] : [];
  });
};
