import type { Token } from "../plugin.ts";

/** The words the rows are read by: what closes one, what opens a clause, a noun's lead, and what stands before a row of predicates or verbs. */
export type RunOnWords = {
  readonly joiners: ReadonlySet<string>;
  readonly clauseOpeners: ReadonlySet<string>;
  readonly leads: ReadonlySet<string>;
  readonly copulas: ReadonlySet<string>;
  readonly infinitives: ReadonlySet<string>;
  readonly exampleOpeners: ReadonlySet<string>;
};

type Pieces = readonly (readonly Token[])[];

/** The first piece of the row that closes at `last`, or undefined when no row closes there. */
export type Row = (pieces: Pieces, last: number, words: RunOnWords) => number | undefined;

/** An item longer than this, in words, is a passage of its own, not one item of a row. */
const ITEM_MAX_WORDS = 14;
/** A thing longer than this, in words, is more than one listed thing. */
const THING_MAX_WORDS = 6;

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";
const formOf = (token: Token | undefined): string | undefined => token?.features?.["VerbForm"];
const isPast = (token: Token | undefined): boolean => token?.pos === "VERB" && formOf(token) === "Part";
/** A past form the tagger took for a finite verb may be a participle all the same (entered, received): the two are spelled alike. */
const mayBePast = (token: Token | undefined): boolean =>
  isPast(token) || (token?.pos === "VERB" && formOf(token) === undefined && token.lemma !== lower(token) && !lower(token).endsWith("s"));
/** A verb form that stands in a noun phrase (participating employees, vesting), not the verb of a clause. */
const isVerbal = (token: Token | undefined): boolean => isPast(token) || formOf(token) === "Ger";

const THING_POS: ReadonlySet<string> = new Set(["NOUN", "PROPN", "NUM", "ADJ"]);
const isThingWord = (token: Token | undefined): boolean => THING_POS.has(token?.pos ?? "");
const isLead = (token: Token | undefined, words: RunOnWords): boolean => token?.pos === "DET" || words.leads.has(lower(token));

/** The first piece of the run of middle items standing right before `last`, or `last` when none does. */
const middlesFrom = (pieces: Pieces, last: number, isMiddle: (piece: readonly Token[]) => boolean): number =>
  pieces.findLastIndex((piece, at) => at < last && (at === 0 || !isMiddle(piece))) + 1;

/** Whether the word at `at` is the verb of a clause: not "to be read", where an infinitive or a copula stands before it. */
const isClauseVerb = (held: readonly Token[], at: number, words: RunOnWords): boolean => {
  const before = lower(held[at - 1]);
  if (held[at]?.pos === "AUX") return true;
  return held[at]?.pos === "VERB" && !isVerbal(held[at]) && !words.infinitives.has(before) && !words.copulas.has(before);
};

/** How many words the longest of the things joined in one item holds: "wages and salaries" is two things of one word each. */
const longestPart = (held: readonly Token[], words: RunOnWords): number => {
  const ends = [...held.flatMap((token, at) => (words.joiners.has(lower(token)) ? [at] : [])), held.length];
  return Math.max(...ends.map((end, at) => end - (ends[at - 1] ?? -1) - 1));
};

const NOT_THING_OPENING_POS: ReadonlySet<string> = new Set(["ADP", "SCONJ", "CCONJ", "ADV"]);

/** Whether the words name a thing: they hold a noun or an adjective, open with no preposition or clause word, and hold no verb but "to vote". */
const namesThing = (held: readonly Token[], words: RunOnWords): boolean => {
  const first = held[0];
  const isClausal = (token: Token, at: number): boolean => (token.pos === "PRON" && !isLead(token, words)) || isClauseVerb(held, at, words);
  return (
    first !== undefined &&
    longestPart(held, words) <= THING_MAX_WORDS &&
    !NOT_THING_OPENING_POS.has(first.pos) &&
    held.at(-1)?.pos !== "ADP" &&
    !words.clauseOpeners.has(lower(first)) &&
    !words.exampleOpeners.has(lower(first)) &&
    held.some(isThingWord) &&
    !held.some(isClausal)
  );
};

/** One word alone between two commas is an item even where the tagger reads it as a verb (clearances, permits, consents). */
const isThingItem = (piece: readonly Token[], words: RunOnWords): boolean => namesThing(piece, words) || (piece.length === 1 && piece[0]?.pos === "VERB");

/** The last thing of a row runs on: a noun phrase after the joining word, then the end, a preposition, another joining word or a participle. */
const runsOnAfter = (rest: readonly Token[], words: RunOnWords): boolean => {
  const end = rest.findIndex((token) => !isThingWord(token) && !isLead(token, words) && formOf(token) !== "Ger");
  if (rest.length === 0 || end === 0) return false;
  const stop = rest.slice(end === -1 ? rest.length : end).find((token) => token.pos !== "ADV");
  return stop === undefined || stop.pos === "ADP" || stop.pos === "PART" || words.joiners.has(lower(stop)) || isPast(stop);
};

/**
 * Whether a piece ends in the first thing of a row: a thing, maybe with its particle ("a pay down, redemption or repayment"). A
 * preposition before an article waits for its object instead ("owned by, or held in, the Company").
 */
const endsInThing = (piece: readonly Token[], next: readonly Token[]): boolean => {
  const last = piece.at(-1);
  if (last?.pos === "ADP" && next[0]?.pos === "DET") return false;
  const end = last?.pos === "ADP" ? piece.at(-2) : last;
  return isThingWord(end) || isVerbal(end) || mayBePast(end);
};

/** Whether the last piece closes a row of things: "fringe or other benefits of any kind", or "and meals as pay". */
const closesThings = (closing: readonly Token[], words: RunOnWords): boolean => {
  const joiner = closing.findIndex((token) => words.joiners.has(lower(token)));
  if (joiner === -1 || !runsOnAfter(closing.slice(joiner + 1), words)) return false;
  return joiner === 0 || namesThing(closing.slice(0, joiner), words);
};

/** "insurance, medical, welfare, fringe or other benefits of any kind": things, the last of which runs on after the joining word. */
export const nounRow: Row = (pieces, last, words) => {
  const closing = pieces[last] ?? [];
  if (!closesThings(closing, words)) return undefined;
  const middle = middlesFrom(pieces, last, (piece) => isThingItem(piece, words));
  if (middle === last && words.joiners.has(lower(closing[0]))) return undefined;
  if (endsInThing(pieces[middle - 1] ?? [], pieces[middle] ?? [])) return middle - 1;
  return middle < last ? middle : undefined;
};

/** "of naming tutors, of fixing their salaries, and of filling vacancies": phrases that open with one preposition, the last after a joining word. */
export const prepositionRow: Row = (pieces, last, words) => {
  const [joiner, preposition] = pieces[last] ?? [];
  if (!words.joiners.has(lower(joiner)) || preposition?.pos !== "ADP") return undefined;
  const opens = (piece: readonly Token[]): boolean =>
    piece.length <= ITEM_MAX_WORDS && lower(piece[0]) === lower(preposition) && !piece.some((_, at) => isClauseVerb(piece, at, words));
  const middle = middlesFrom(pieces, last, opens);
  if (middle === last) return undefined;
  return pieces[middle - 1]?.some((token) => lower(token) === lower(preposition)) === true ? middle - 1 : middle;
};

/** The tagger reads a bare verb it does not know as a noun or an adjective (redeem, waive), so a guessed tag may be a verb too. */
export const isBareVerb = (token: Token | undefined): boolean => {
  if (token === undefined || token.lemma !== token.surface.toLowerCase() || isVerbal(token)) return false;
  return token.pos === "VERB" || token.features?.["AlsoVerb"] === "Yes" || (token.features?.["Guess"] === "Yes" && token.pos !== "PROPN");
};

const OBJECT_LEAD_POS: ReadonlySet<string> = new Set(["DET", "ADP", "PART"]);

/** A verb alone, or a verb with its object: "waive", "file any return", "enter into any agreement", "settle or drop any claim". */
const opensWithVerb = (piece: readonly Token[], words: RunOnWords): boolean => {
  const [verb, next, after] = piece;
  if (!isBareVerb(verb) || piece.length > ITEM_MAX_WORDS) return false;
  return next === undefined || OBJECT_LEAD_POS.has(next.pos) || isLead(next, words) || (words.joiners.has(lower(next)) && isBareVerb(after));
};

/** Whether an infinitive or a modal, and the bare verb it governs, stand before the row: "shall make", "will not pay", "to breach". */
const governsVerbs = (before: readonly Token[], words: RunOnWords): boolean =>
  before.some((token, at) => {
    const governs = token.pos === "AUX" || words.infinitives.has(lower(token));
    return governs && isBareVerb(before.slice(at + 1).find((next) => next.pos !== "ADV"));
  });

/** "shall change any period, file any return, or settle any claim": bare verbs under one modal or infinitive, each with its object. */
export const verbRow: Row = (pieces, last, words) => {
  const closing = pieces[last] ?? [];
  const opensJoined = words.joiners.has(lower(closing[0]));
  const isClosing = opensJoined
    ? opensWithVerb(closing.slice(1), words)
    : opensWithVerb(closing, words) && closing.some((token, at) => words.joiners.has(lower(token)) && isBareVerb(closing[at + 1]));
  if (!isClosing) return undefined;
  const middle = middlesFrom(pieces, last, (piece) => opensWithVerb(piece, words));
  const isSeries = middle < last || !opensJoined;
  return isSeries && governsVerbs(pieces.slice(0, middle).flat(), words) ? middle - 1 : undefined;
};

/** The words of the last predicate before its joining word: "worn-out or no longer useful". */
const PREDICATE_MAX_WORDS = 3;

/** "are surplus, obsolete, worn-out or no longer useful in the business": single words after a copula, the last of which runs on. */
export const predicateRow: Row = (pieces, last, words) => {
  const joiner = (pieces[last] ?? []).findIndex((token) => words.joiners.has(lower(token)));
  if (joiner < 1 || joiner > PREDICATE_MAX_WORDS) return undefined;
  const middle = middlesFrom(pieces, last, (piece) => piece.length === 1);
  return middle < last && words.copulas.has(lower(pieces[middle - 1]?.at(-2))) ? middle - 1 : undefined;
};

/** Fewer participles than this after the first, with no joining word to close them, may be asides. */
const MIN_OPEN_PARTICIPLES = 3;

/** "plans established, maintained or contributed to by", "is sponsored, maintained, required to be paid, entered into by": participles in a row. */
export const participleRow: Row = (pieces, last, words) => {
  const closing = pieces[last] ?? [];
  const opens = (piece: readonly Token[]): boolean => mayBePast(piece[0]) && piece.length <= ITEM_MAX_WORDS;
  if (!mayBePast(closing[0])) return undefined;
  const middle = middlesFrom(pieces, last, opens);
  const first = pieces[middle - 1] ?? [];
  if (!isPast(first.at(-1))) return undefined;
  const isClosed = words.joiners.has(lower(closing[1])) && mayBePast(closing[2]);
  const isOpenRow = words.copulas.has(lower(first.at(-2))) && last - middle + 1 >= MIN_OPEN_PARTICIPLES;
  return isClosed || isOpenRow ? middle - 1 : undefined;
};
