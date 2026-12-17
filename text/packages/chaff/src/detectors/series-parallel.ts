import type { Token } from "../plugin.ts";
import { isWord, type Item } from "./bare-word-list.ts";

/** One word of an item, a hyphenated compound read as one (worn-out, royalty-free): its part of speech is its last word's. */
type Unit = { readonly surface: string; readonly pos: string; readonly last: Token };

const isHyphen = (token: Token): boolean => token.surface === "-";

const touches = (left: Token, right: Token): boolean => left.span.end === right.span.start;

/** The units of an item: a word joins the one before it when a hyphen stands between them with no space. */
const unitsOf = (item: Item): Unit[] =>
  item.tokens.filter(isWord).reduce<Unit[]>((units, token, at, words) => {
    const before = words[at - 1];
    const joined = before !== undefined && touches(before, token) && (isHyphen(token) || isHyphen(before));
    const previous = units.at(-1);
    if (!joined || previous === undefined) return [...units, { surface: token.surface, pos: token.pos, last: token }];
    return [...units.slice(0, -1), { surface: previous.surface + token.surface, pos: isHyphen(token) ? previous.pos : token.pos, last: token }];
  }, []);

/**
 * The tagger reads a bare verb as a noun (sort, solicit): a noun it also knows as a verb, or one whose tag it guessed, may
 * stand in a row of verbs.
 */
const kindOf = (unit: Unit): string => {
  const features = unit.last.features ?? {};
  return unit.pos === "NOUN" && (features["AlsoVerb"] === "Yes" || features["Guess"] === "Yes") ? "VERB" : unit.pos;
};

/** Verbs are parallel only in one form: all bare (sell, lease), all past participles (established, maintained), or all else. */
const formOf = (unit: Unit): string => {
  if (unit.last.features?.["VerbForm"] === "Part") return "part";
  return unit.last.lemma === unit.surface.toLowerCase() ? "base" : "other";
};

/** What two items of one series share: the kind of word, and for a verb its form. */
const signatureOf = (unit: Unit): string => {
  const kind = kindOf(unit);
  return kind === "VERB" ? `${kind}:${formOf(unit)}` : kind;
};

/**
 * A row of single words closed inside a long item is read only for verbs (sell, lease, license or transfer the shares):
 * the same row of adjectives ("in electronic, tangible, oral or visual form") was measured to cost findings the corpus judged correct.
 */
const SERIES_KIND = "VERB";

/** A word that may stand between the head of a series item and its joining word: the particle of a phrasal verb (enter into). */
const PARTICLE_POS: ReadonlySet<string> = new Set(["ADP", "PART"]);

/** A word that may stand between a joining word and the item after it (or otherwise transfer, or materially amend). */
const isModifier = (unit: Unit): boolean => unit.pos === "ADV";

const lower = (unit: Unit | undefined): string => unit?.surface.toLowerCase() ?? "";

/**
 * The signature of the last item of a series that carries its object ("recruit or encourage any staff to leave"): one word, maybe
 * with its particle, a joining word, and a word of the same kind after it. Undefined when the item is not one.
 */
const closingSignature = (item: Item, joiners: ReadonlySet<string>): string | undefined => {
  const units = unitsOf(item);
  const joiner = units.findIndex((unit) => joiners.has(lower(unit)));
  const head = units[0];
  if (head === undefined || joiner < 1 || joiner > 2) return undefined;
  if (joiner === 2 && !PARTICLE_POS.has(units[1]?.pos ?? "")) return undefined;
  const next = units.slice(joiner + 1).find((unit) => !isModifier(unit));
  const signature = signatureOf(head);
  return kindOf(head) === SERIES_KIND && next !== undefined && signatureOf(next) === signature ? signature : undefined;
};

/** An item that is one word of the given signature: one middle item of a series of single words. */
const isSingleOf = (item: Item, signature: string): boolean => {
  const units = unitsOf(item);
  return units.length === 1 && units[0] !== undefined && signatureOf(units[0]) === signature;
};

const commasOf = (items: readonly Item[]): number[] => items.flatMap((item) => (item.commaAfter === undefined ? [] : [item.commaAfter]));

/**
 * The commas of a series of single words whose last item carries its object ("not solicit, induce, recruit or encourage any
 * staff to leave"). The first word may end the item before the row ("to renew, extend, refinance or refund any debt") when it
 * and the closing word are both tagged verbs; otherwise the row itself must hold two words, so a clause before it ("If it
 * fails, stop or pause the work") keeps its comma. A closing word tagged as a noun ("sell, lease, license or transfer the
 * shares") was measured to cost a finding judged correct when the item before the row was read as its first word.
 */
const runOnSeriesCommas = (items: readonly Item[], last: number, joiners: ReadonlySet<string>): number[] => {
  const closing = items[last];
  const signature = closing === undefined ? undefined : closingSignature(closing, joiners);
  if (signature === undefined || closing === undefined) return [];
  const breaks = items.findLastIndex((item, index) => index < last && !isSingleOf(item, signature));
  const start = breaks + 1;
  const first = items[breaks];
  const firstTail = first === undefined ? undefined : unitsOf(first).at(-1);
  const headTag = unitsOf(closing)[0]?.pos;
  const sharesTag = firstTail !== undefined && firstTail.pos !== "NOUN" && headTag !== "NOUN" && signatureOf(firstTail) === signature;
  if (sharesTag && last - start >= 1) return commasOf(items.slice(breaks, last));
  return last - start >= 2 ? commasOf(items.slice(start, last)) : [];
};

const ARTICLE_POS = "DET";

/** An item ending in an article and an adjective ("grant the user a perpetual"): the first of a row of coordinate adjectives. */
const opensAdjectives = (item: Item): boolean => {
  const units = unitsOf(item);
  return units.at(-1)?.pos === "ADJ" && units.at(-2)?.pos === ARTICLE_POS;
};

/** Fewer middle adjectives than this, between the article's and the noun's, leave the row counted. */
const MIN_MIDDLE_ADJECTIVES = 2;

/** At most this many words in a middle adjective of the row ("worldwide royalty-free"). */
const ADJECTIVE_ITEM_MAX_UNITS = 2;

const isAdjectiveItem = (item: Item): boolean => {
  const units = unitsOf(item);
  return units.length > 0 && units.length <= ADJECTIVE_ITEM_MAX_UNITS && units.at(-1)?.pos === "ADJ";
};

/**
 * The commas of a row of coordinate adjectives before one noun, with no joining word ("a perpetual, irrevocable, worldwide,
 * royalty-free licence"): from the article's adjective through each short adjective item after it. A shorter row
 * ("a worldwide, non-exclusive licence") was measured to cost findings the corpus judged correct, so it stays counted.
 */
const adjectiveRowCommas = (items: readonly Item[]): number[] =>
  items.flatMap((item, at) => {
    if (!opensAdjectives(item)) return [];
    const end = items.findIndex((next, index) => index > at && !isAdjectiveItem(next));
    const stop = end === -1 ? items.length - 1 : end;
    return stop - at > MIN_MIDDLE_ADJECTIVES ? commasOf(items.slice(at, stop)) : [];
  });

/** The commas of the series that the part of speech tells apart: a row of single words closed inside a long item, and coordinate adjectives. */
export const parallelSeriesCommas = (items: readonly Item[], joiners: ReadonlySet<string>): number[] => [
  ...items.flatMap((_, at) => (at > 0 ? runOnSeriesCommas(items, at, joiners) : [])),
  ...adjectiveRowCommas(items),
];
