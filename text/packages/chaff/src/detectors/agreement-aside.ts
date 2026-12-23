import type { Lexicon, Token } from "../plugin.ts";

/**
 * 主語の後ろに読点で開いた例（Some projects, such as Helm have begun）の、動詞の前に閉じる読点が無いもの。
 * 主語が文を開き、例が一つの名詞句で、その後ろが助動詞か be / have の形のときだけ数える。
 */

export type AsideLists = { readonly markers: readonly (readonly string[])[]; readonly verbs: ReadonlySet<string> };

export const asideListsOf = (lexicon: Lexicon | undefined, verbs: ReadonlySet<string>): AsideLists => {
  const inGroup = (group: string): string[] => (lexicon ?? []).filter((entry) => entry.group === group).map((entry) => entry.pattern.toLowerCase());
  return { markers: inGroup("marker").map((marker) => marker.split(/\s+/u)), verbs: new Set([...verbs, ...inGroup("verb")]) };
};

const ALL_LOWER = /^\p{Ll}+$/u;
const SUBJECT_POS: ReadonlySet<string> = new Set(["DET", "ADJ", "NOUN", "PROPN", "NUM"]);
const EXAMPLE_POS: ReadonlySet<string> = new Set(["DET", "ADJ", "NOUN", "PROPN", "CCONJ"]);
const NOUN_POS: ReadonlySet<string> = new Set(["NOUN", "PROPN"]);

const isNoun = (token: Token | undefined): boolean => NOUN_POS.has(token?.pos ?? "");

const isPredicate = (token: Token | undefined, verbs: ReadonlySet<string>): boolean =>
  token !== undefined && ALL_LOWER.test(token.surface) && (token.pos === "AUX" || (token.pos === "VERB" && verbs.has(token.surface)));

/**
 * 名詞の後ろで、新しい名詞句を始める語。例の名詞に掛かる節の主語で、その後ろの動詞は節のもの
 * （such as the tools users have / such as the data Helm has / such as the forms the clerk has）。
 */
const opensOwnSubject = (before: Token | undefined, token: Token): boolean => {
  if (!isNoun(before)) return false;
  if (token.pos === "DET" || (token.pos === "PROPN" && before?.pos === "NOUN")) return true;
  return token.pos === "NOUN" && before?.features?.["Number"] === "Plur";
};

const isOnePhrase = (tokens: readonly Token[], allowed: ReadonlySet<string>): boolean =>
  isNoun(tokens.at(-1)) && tokens.every((token, k) => allowed.has(token.pos) && !opensOwnSubject(tokens[k - 1], token));

/** at の読点が開いた例の後ろの、閉じる読点の無い動詞の位置。無ければ undefined。 */
export const openAsideVerbAt = (tokens: readonly Token[], at: number, { markers, verbs }: AsideLists): number | undefined => {
  if (tokens[at]?.surface !== ",") return undefined;
  const marker = markers.find((words) => words.every((word, k) => tokens[at + 1 + k]?.surface.toLowerCase() === word));
  if (marker === undefined || !isOnePhrase(tokens.slice(0, at), SUBJECT_POS)) return undefined;
  const from = at + 1 + marker.length;
  const verbAt = tokens.findIndex((token, index) => index >= from && isPredicate(token, verbs));
  if (verbAt === -1 || !isOnePhrase(tokens.slice(from, verbAt), EXAMPLE_POS)) return undefined;
  // A comma before a later verb closes the aside there: the verb found belongs to a clause inside it.
  const closedLater = tokens.some((token, index) => index > verbAt && token.surface === "," && isPredicate(tokens[index + 1], verbs));
  return closedLater ? undefined : verbAt;
};
