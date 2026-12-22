import { escapeRegExp } from "../orthography.ts";

// Hyphens that one spelling rule places, whatever else the document writes: a phrasal verb is two words (check in) where its
// noun is hyphenated (the check-in desk), and in a number written out the hyphen joins only tens and units (one hundred twenty).

export type HyphenSlip = { readonly index: number; readonly written: string; readonly other: string; readonly kind: "verb" | "number" };

/** The words that make a hyphenated compound a verb: a lead before the pronoun, a modal after it, the pronouns and the particles. */
export type VerbFrame = {
  readonly leads: readonly string[];
  readonly modals: readonly string[];
  readonly pronouns: readonly string[];
  readonly particles: readonly string[];
};

/** The words of a number: digits (one, twenty) and the words that multiply them (hundred, thousand). */
export type NumberWords = { readonly digits: readonly string[]; readonly places: readonly string[] };

const alternation = (words: readonly string[]): string => words.map(escapeRegExp).join("|");

const slipsOf = (text: string, pattern: RegExp, kind: HyphenSlip["kind"]): HyphenSlip[] =>
  [...text.matchAll(pattern)].flatMap((match): HyphenSlip[] => {
    const written = match.groups?.["word"];
    if (written === undefined) return [];
    return [{ index: match.index + match[0].length - written.length - (match.groups?.["rest"]?.length ?? 0), written, other: written.replace("-", " "), kind }];
  });

/** "do I check-in", "you can sign-up": a hyphenated phrasal compound where the frame wants a plain verb. */
export const verbHyphens = (text: string, frame: VerbFrame): HyphenSlip[] => {
  if (frame.pronouns.length === 0 || frame.particles.length === 0) return [];
  const pronoun = `(?:${alternation(frame.pronouns)})`;
  const word = `(?<word>\\p{Ll}+-(?:${alternation(frame.particles)}))(?![\\p{L}\\p{N}-])`;
  const frames = [
    ...(frame.leads.length > 0 ? [`(?:${alternation(frame.leads)})\\s+${pronoun}\\s+`] : []),
    ...(frame.modals.length > 0 ? [`${pronoun}\\s+(?:${alternation(frame.modals)})\\s+`] : []),
  ];
  return frames.flatMap((head) => slipsOf(text, new RegExp(`(?<![\\p{L}])${head}${word}`, "giu"), "verb")).toSorted((left, right) => left.index - right.index);
};

/** "one-hundred twenty": a digit hyphened to a place word, with more of the number after it. */
export const numberHyphens = (text: string, words: NumberWords): HyphenSlip[] => {
  if (words.digits.length === 0 || words.places.length === 0) return [];
  const digit = `(?:${alternation(words.digits)})`;
  const pattern = new RegExp(`(?<![\\p{L}-])(?<word>${digit}-(?:${alternation(words.places)}))(?<rest>\\s+${digit})(?![\\p{L}])`, "giu");
  return slipsOf(text, pattern, "number");
};
