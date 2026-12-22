import { escapeRegExp } from "../orthography.ts";

// A compound the document hyphens between a determiner and its noun ("a tax-exempt shop"), written spaced once in that same
// place ("a tax exempt shop"). Before a noun the hyphen holds the compound together; after a verb ("you are tax exempt") it
// need not, so only the place before a noun is compared: a spaced form counts only where the tagger reads the next word as a
// noun ("the steady state by iterating" is the noun itself).

export type SpacedAttributive = { readonly index: number; readonly written: string; readonly other: string; readonly count: number };

/** A sentence, where it starts, and the offsets in the document where the tagger read a noun. */
type Placed = { readonly text: string; readonly start: number; readonly nouns: ReadonlySet<number> };
type Use = { readonly key: string; readonly index: number; readonly written: string; readonly hyphened: boolean; readonly beforeNoun: boolean };

const LEADING_SPACE = /^\s*/u;

/** The hyphened form is written this often at least before one spaced form is read as the slip. */
const MIN_HYPHENED = 2;
/** The spaced form is the minority: at most this share of the uses before a noun. */
const MINORITY_SHARE = 1 / 3;

const usesIn = (sentences: readonly Placed[], determiners: readonly string[]): Use[] => {
  const determiner = determiners.map(escapeRegExp).join("|");
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}-])(?:${determiner})\\s+(?<first>\\p{L}+)(?<joint>[- ])(?<second>\\p{Ll}{3,})(?=\\s+\\p{L})`, "giu");
  return sentences.flatMap((sentence) =>
    [...sentence.text.matchAll(pattern)].flatMap((match): Use[] => {
      const { first, joint, second } = match.groups ?? {};
      if (first === undefined || joint === undefined || second === undefined) return [];
      const written = `${first}${joint}${second}`;
      const end = match.index + match[0].length;
      const next = sentence.start + end + (LEADING_SPACE.exec(sentence.text.slice(end))?.[0].length ?? 0);
      const index = sentence.start + end - written.length;
      return [{ key: `${first.toLowerCase()} ${second}`, index, written, hyphened: joint === "-", beforeNoun: sentence.nouns.has(next) }];
    }),
  );
};

/** The spaced forms before a noun of compounds the document hyphens there at least twice, when they are the minority. */
export const spacedAttributives = (sentences: readonly Placed[], determiners: readonly string[]): SpacedAttributive[] => {
  if (determiners.length === 0) return [];
  const uses = usesIn(sentences, determiners);
  return uses.flatMap((use) => {
    if (use.hyphened || !use.beforeNoun) return [];
    const same = uses.filter((other) => other.key === use.key);
    const hyphened = same.filter((other) => other.hyphened);
    const first = hyphened[0];
    if (first === undefined || hyphened.length < MIN_HYPHENED || (same.length - hyphened.length) / same.length > MINORITY_SHARE) return [];
    return [{ index: use.index, written: use.written, other: first.written, count: hyphened.length }];
  });
};
