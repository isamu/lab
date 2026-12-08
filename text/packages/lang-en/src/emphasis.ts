// A word written in capitals for emphasis (the office will NEVER call you), told from an acronym by the dictionary and by how
// the tagger read it in its sentence.

const CAPITALS = /^\p{Lu}{2,}$/u;
const LOWERCASE = /\p{Ll}/u;

const ADVERB_TAGS: ReadonlySet<string> = new Set(["RB", "RBR", "RBS"]);
const INTERJECTION_TAG = "UH";

/**
 * Penn tags of closed word classes: preposition, conjunction, determiner, numeral, pronoun, particle, modal. An acronym names a
 * thing, so it stands where a noun stands, never where one of these does.
 */
const CLOSED_CLASS_TAGS: ReadonlySet<string> = new Set(["IN", "CC", "DT", "PDT", "CD", "PRP", "PRP$", "TO", "RP", "MD", "WDT", "WP", "EX"]);

/** A determiner or possessive opens a noun phrase: what follows it (the IT team, the US office) is a name, though a numeral may come between (the ONE storm). */
const NOUN_PHRASE_OPENERS: ReadonlySet<string> = new Set(["DT", "PDT", "PRP$", "POS"]);

/** What can stand right before a finite verb in a sentence: a common noun or pronoun subject, or a modal (a hurricane DID form). */
const SUBJECT_TAGS: ReadonlySet<string> = new Set(["NN", "NNS", "PRP", "MD"]);

type TaggedWord = { readonly value: string; readonly pos: string };

type TagsOf = (word: string) => readonly string[] | undefined;

/**
 * The dictionary knows the lower-case word, and only as an adverb (never, always, also). An acronym names a thing, so a word
 * with no noun or adjective reading cannot be one. A word that is also a noun or an adjective (fast, eagle, cheese) is kept:
 * FAST and EAGLE are a telescope and a simulation, and the context tagger cannot tell them from emphasis.
 */
export const isEmphasisedAdverb = (surface: string, tagsOf: TagsOf): boolean => {
  if (!CAPITALS.test(surface)) return false;
  const tags = tagsOf(surface.toLowerCase()) ?? [];
  return tags.length > 0 && tags.every((tag) => ADVERB_TAGS.has(tag));
};

/** Two-letter interjections are acronyms too often (HA high availability, OH Ohio, UH a university). */
const INTERJECTION_MIN_LENGTH = 3;

/**
 * The dictionary knows the lower-case word as an interjection, and otherwise only as an adverb (hey, huh, yes). Like an
 * adverb, an interjection names nothing, so the capitals (HEY the mail service) are a name or a word written loud, not an
 * acronym to spell out.
 */
export const isCapitalisedInterjection = (surface: string, tagsOf: TagsOf): boolean => {
  if (!CAPITALS.test(surface) || [...surface].length < INTERJECTION_MIN_LENGTH) return false;
  const tags = tagsOf(surface.toLowerCase()) ?? [];
  return tags.includes(INTERJECTION_TAG) && tags.every((tag) => tag === INTERJECTION_TAG || ADVERB_TAGS.has(tag));
};

/** Shorter capitals that spell a word are acronyms too often (PIE, GUT, JAR, TAP): only words this long are read from the vocabulary alone. */
const ORDINARY_WORD_MIN_LENGTH = 4;

/** Penn tags of the open word classes: common noun, verb, adjective, adverb. */
const OPEN_CLASS_TAG = /^(?:NNS?|VB[DGNPZ]?|JJ[RS]?|RB[RS]?)$/u;

/**
 * The tagger's vocabulary knows the lower-case word as an ordinary English word (start, return, none, thank, safe) and never as
 * a proper noun. Acronyms the vocabulary holds are proper nouns or absent (NASA, NIST, HTTP), so these capitals spell the word.
 * A word that is also an acronym (FAST the telescope) is given up: precision first, and only meaning tells the two apart.
 */
export const isCapitalisedOrdinaryWord = (surface: string, tagsOf: TagsOf): boolean => {
  if (!CAPITALS.test(surface) || [...surface].length < ORDINARY_WORD_MIN_LENGTH) return false;
  const tags = tagsOf(surface.toLowerCase()) ?? [];
  return tags.some((tag) => OPEN_CLASS_TAG.test(tag)) && !tags.some((tag) => tag.startsWith("NNP"));
};

/** WordNet's lexicographer file of ordinary adjectives (adj.all). */
const ADJECTIVE_SENSE = 0;

/**
 * The tagger's vocabulary lacks the word, but WordNet knows it as an adjective (oblong, ovate): a shape or colour written as a
 * label's value in capitals. WordNet holds acronyms as organisations or substances (NASA, DNA), not as adjectives.
 */
export const isCapitalisedAdjective = (surface: string, tagsOf: TagsOf, sensesOf: (word: string) => readonly number[]): boolean => {
  if (!CAPITALS.test(surface) || [...surface].length < ORDINARY_WORD_MIN_LENGTH) return false;
  const word = surface.toLowerCase();
  return tagsOf(word) === undefined && sensesOf(word).includes(ADJECTIVE_SENSE);
};

const BE_FORMS: ReadonlySet<string> = new Set(["am", "is", "are", "was", "were", "be", "been"]);

/** Prepositions and particles (OUT, OFF, OVER) that can close a sentence after a form of be. */
const PREDICATE_PARTICLE_TAGS: ReadonlySet<string> = new Set(["IN", "RP"]);

/** Two-letter particles are state or company names too often (IN Indiana, ON Ontario, UP Union Pacific). */
const PREDICATE_PARTICLE_MIN_LENGTH = 3;

const SENTENCE_END = /^[.!?]$/u;

/**
 * A preposition or particle closing a sentence right after a lower-case form of be (version 26 is OUT!): the predicate of the
 * sentence, where a noun would need a determiner (is the OUT). Nothing follows it but the sentence's last mark.
 */
const isPredicateParticle = (word: TaggedWord, previous: TaggedWord, next: TaggedWord | undefined): boolean =>
  PREDICATE_PARTICLE_TAGS.has(word.pos) &&
  [...word.value].length >= PREDICATE_PARTICLE_MIN_LENGTH &&
  BE_FORMS.has(previous.value) &&
  (next === undefined || SENTENCE_END.test(next.value));

/** After a verb, a word the tagger read as a noun must also be a verb in the dictionary (DID form), or it is what the capitals name (DID token). */
const canFollowVerb = (next: TaggedWord, tagsOf: TagsOf): boolean => !next.pos.startsWith("NN") || (tagsOf(next.value.toLowerCase()) ?? []).includes("VB");

/**
 * The tagger read the capitals word, in its sentence, as one of the dictionary's readings of the lower-case word, and that
 * reading is a closed class (AFTER the departure, NOR a remote position), or a verb right after its subject (a hurricane DID
 * form). The word sits inside lower-case prose, with a lower-case word on each side: at the start of a sentence (ON
 * Semiconductor), at its end (via IT.) or on a line alone (AT.) there is nothing to read it in. A verb after anything but its
 * subject, or before a noun, stays a name: on the GOES satellites, the states are: LISTEN, the user DID token. Adjectives
 * stay too: the WHOLE month reads like the SAFE framework, and only meaning tells them apart.
 */
const isReadAsWord = (tagged: readonly TaggedWord[], at: number, tagsOf: TagsOf): boolean => {
  const word = tagged[at];
  const [previous, next] = [tagged[at - 1], tagged[at + 1]];
  if (word === undefined || previous === undefined) return false;
  if (!(tagsOf(word.value.toLowerCase()) ?? []).includes(word.pos)) return false;
  if (isPredicateParticle(word, previous, next)) return true;
  if (next === undefined || !LOWERCASE.test(previous.value) || !LOWERCASE.test(next.value)) return false;
  if (CLOSED_CLASS_TAGS.has(word.pos)) return word.pos === "CD" || !NOUN_PHRASE_OPENERS.has(previous.pos);
  return word.pos.startsWith("VB") && SUBJECT_TAGS.has(previous.pos) && canFollowVerb(next, tagsOf);
};

/** A word joined to its neighbour with no space (US-CERT, SOME/2, IT's) is part of a compound, a label or a name, not a word on its own. */
const JOINED = /[\p{L}\p{N}_&/'’-]/u;

type WordSpan = { readonly start: number; readonly end: number };

export const standsAlone = (text: string, span: WordSpan): boolean => !JOINED.test(text.charAt(span.start - 1)) && !JOINED.test(text.charAt(span.end));

const HYPHENS = /[-‐‑]/u;

/** A word hyphened to another (LAST-ACK, DRUM-TAPS) is one part of a compound, which the vocabulary does not hold as a whole. */
export const isHyphenated = (text: string, span: WordSpan): boolean => HYPHENS.test(text.charAt(span.start - 1)) || HYPHENS.test(text.charAt(span.end));

/** A capitals word the sentence reads as an English word (not the adverb-only case above), so emphasis and not an acronym. */
export const isEmphasisedWord = (tagged: readonly TaggedWord[], at: number, tagsOf: TagsOf): boolean => {
  const surface = tagged[at]?.value ?? "";
  return CAPITALS.test(surface) && isReadAsWord(tagged, at, tagsOf);
};
