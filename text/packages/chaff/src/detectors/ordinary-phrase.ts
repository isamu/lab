// Where a lower-case word that a defined term shares is the ordinary word in a phrase of its own, not the term, and where
// a quoted term is named rather than used. Pure: the tokens, the source and the lexicons' words are passed in.
import { escapeRegExp } from "../orthography.ts";
import type { Token } from "../plugin.ts";

/** Words that narrow a noun into a kind of its own (a common parent, a limited liability company). */
const NARROWING = new Set(["ADJ", "NOUN"]);
const LOWER_START = /^\p{Ll}/u;
/** How far back from an opening quote the words that name it as a term are looked for. */
const CUE_LOOK_BACK = 40;
const LETTER = /\p{L}/u;
const LATIN = /\p{Script=Latin}/u;

/** Words that make a noun phrase point at particular things: an article, a determiner, a number, a possessive. */
const DETERMINING = new Set(["DET", "NUM"]);

const isDetermining = (token: Token | undefined): boolean =>
  token !== undefined && (DETERMINING.has(token.pos) || token.features?.["Poss"] === "Yes" || token.surface === "'s" || token.surface === "’s");

/**
 * A kind pointer with nothing that determines it, before a plural (relative to other companies in the industry): the rest
 * of a kind of thing, not the others among the defined ones (the other parties, its other subsidiaries).
 */
const namesRestOfKind = (tokens: readonly Token[], at: number, kindPointers: readonly string[]): boolean => {
  const pointer = tokens[at - 1];
  const isKind = pointer !== undefined && kindPointers.some((word) => word.toLowerCase() === pointer.surface.toLowerCase());
  return isKind && tokens[at]?.features?.["Number"] === "Plur" && !isDetermining(tokens[at - 2]);
};

/** Words that open a noun phrase: a gerund after one is inside the phrase, modifying the noun (a certain branding agreement). */
const PHRASE_OPENERS = new Set(["DET", "ADJ"]);

/**
 * A gerund inside a noun phrase works as an adjective (that certain branding license agreement, a hosting agreement): it
 * narrows the noun after it into a kind of its own. After a preposition or a verb it is a verb taking an object
 * (including license agreements), and narrows nothing.
 */
const isGerundModifier = (tokens: readonly Token[], at: number): boolean => {
  const gerund = tokens[at];
  return gerund?.features?.["VerbForm"] === "Ger" && LOWER_START.test(gerund.surface) && PHRASE_OPENERS.has(tokens[at - 1]?.pos ?? "");
};

/**
 * An adjective, a noun or a gerund of the same Latin-script phrase right before the use narrows it into a phrase of its own
 * (the common parent, a limited liability company, a branding agreement), unless it is a word that points at the defined
 * thing (the other party).
 * A kind pointer bare before a plural (other companies) names the rest of a kind and narrows too.
 */
export const isNarrowedUse = (tokens: readonly Token[], at: number, pointers: readonly string[], kindPointers: readonly string[] = []): boolean => {
  const before = tokens[at - 1];
  if (before === undefined || !LATIN.test(before.surface)) return false;
  if (!NARROWING.has(before.pos)) return isGerundModifier(tokens, at - 1);
  return !pointers.some((pointer) => pointer.toLowerCase() === before.surface.toLowerCase()) || namesRestOfKind(tokens, at, kindPointers);
};

const COORDINATORS = new Set(["and", "or"]);

/**
 * The use is one of two words joined by and / or in front of a noun they share (customer and supplier information): it
 * modifies that noun beside an ordinary word of its kind, so it is the ordinary word too. last is the use's last token.
 */
export const isCoordinatedModifier = (tokens: readonly Token[], at: number, last: number): boolean => {
  const [partner, joiner, head] = [tokens[at - 2], tokens[at - 1], tokens[last + 1]];
  if (partner === undefined || joiner === undefined || head === undefined) return false;
  const lowerWord = NARROWING.has(partner.pos) && LOWER_START.test(partner.surface) && LATIN.test(partner.surface);
  return COORDINATORS.has(joiner.surface.toLowerCase()) && lowerWord && head.pos === "NOUN" && LOWER_START.test(head.surface);
};

/**
 * A partitive picks some out of the kind: "some of these terms", "many of the services". The defined term names one
 * thing or one set, so items picked from it are the ordinary word.
 */
export const isPartitiveUse = (tokens: readonly Token[], at: number, quantifiers: readonly string[]): boolean => {
  const [quantifier, of, determiner] = [tokens[at - 3], tokens[at - 2], tokens[at - 1]];
  if (quantifier === undefined || of?.surface.toLowerCase() !== "of" || determiner?.pos !== "DET") return false;
  return quantifiers.some((word) => word.toLowerCase() === quantifier.surface.toLowerCase());
};

/**
 * The use heads a phrase that names a kind of thing with "of" and a bare noun (certificates of deposit, letters of credit);
 * "of" followed by an article, a pronoun or a name (the certificate of the Company) is the defined thing again.
 * last is the index of the use's last token.
 */
export const headsKindPhrase = (tokens: readonly Token[], last: number): boolean => {
  const of = tokens[last + 1];
  const noun = tokens[last + 2];
  return of !== undefined && noun !== undefined && of.surface.toLowerCase() === "of" && noun.pos === "NOUN" && LOWER_START.test(noun.surface);
};

/** Every position of part inside whole, overlapping ones too. */
const positionsOf = (whole: string, part: string): number[] =>
  Array.from({ length: whole.length }, (_, index) => index).filter((index) => part !== "" && whole.startsWith(part, index));

/** The use sits inside another defined term written out in any case (certificate of merger, where Certificate of Merger is defined). */
export const insideLongerTerm = (source: string, offset: number, term: string, defined: readonly string[]): boolean =>
  defined.some((longer) => {
    if (longer.length <= term.length) return false;
    const lowerLonger = longer.toLowerCase();
    return positionsOf(lowerLonger, term.toLowerCase()).some((at) => {
      const start = offset - at;
      return start >= 0 && source.slice(start, start + longer.length).toLowerCase() === lowerLonger;
    });
  });

/**
 * A quoted term that the words before its opening quote name as a term (the definition of "Material Adverse Effect",
 * the term "Affiliate"): the term is mentioned, not used again. opening is the offset of the opening quote.
 */
export const isNamedAsTerm = (source: string, opening: number, cues: readonly string[]): boolean => {
  const before = source
    .slice(Math.max(0, opening - CUE_LOOK_BACK), opening)
    .trimEnd()
    .toLowerCase();
  return cues.some((cue) => {
    const lower = cue.toLowerCase();
    return lower !== "" && before.endsWith(lower) && !LETTER.test(before.charAt(before.length - lower.length - 1));
  });
};

/** How far back from an opening quote the bracket that holds it is looked for. */
const BRACKET_LOOK_BACK = 60;
const OPENING_BRACKETS = ["(", "（"];

/**
 * A quote right after an opening bracket and words that give a name (referred to herein as the "Series B Stock",
 * hereinafter "SLA"): the bracket names the term there, a definition of its own, not a use set in quotes again.
 * opening is the offset of the opening quote; markers are the definition-marker words.
 */
export const isInNamingBracket = (source: string, opening: number, markers: readonly string[]): boolean => {
  const before = source.slice(Math.max(0, opening - BRACKET_LOOK_BACK), opening);
  const bracket = Math.max(...OPENING_BRACKETS.map((open) => before.lastIndexOf(open)));
  const words = markers
    .filter((marker) => marker !== "")
    .toSorted((left, right) => right.length - left.length)
    .map(escapeRegExp);
  if (bracket === -1 || words.length === 0) return false;
  const inside = before.slice(bracket + 1).trim();
  return inside !== "" && new RegExp(String.raw`^(?:(?:${words.join("|")})[\s,、]*)+$`, "iu").test(inside);
};
