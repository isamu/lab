import type { Token } from "../plugin.ts";

/**
 * 文中に並べた (i) (ii) … の項目で、一つだけ前にセミコロンが無いもの（in any way (iv) to support）。
 * ほかの項目がどれもセミコロン（; and / ; or を含む）の後ろにあり、その一つだけが語の直後にあるときに数える。
 */

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"];
const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
const MIN_ITEMS = 4;
const WORD = /^[\p{L}\p{N}]/u;
const JOINERS = new Set(["and", "or"]);

type Marker = { readonly open: number; readonly rank: number };

const rankOf = (label: string): number => {
  const roman = ROMAN.indexOf(label);
  if (roman !== -1) return roman;
  const letter = LETTERS.indexOf(label);
  if (letter !== -1) return letter;
  return /^\d+$/u.test(label) ? Number(label) - 1 : -1;
};

const markersIn = (tokens: readonly Token[]): Marker[] =>
  tokens.flatMap((token, at) => {
    const [label, close] = [tokens[at + 1], tokens[at + 2]];
    if (token.surface !== "(" || close?.surface !== ")" || label === undefined) return [];
    const rank = rankOf(label.surface);
    return rank === -1 ? [] : [{ open: at, rank }];
  });

type Boundary = "semicolon" | "word" | "other";

/** and / or だけの区切り（c and (d)）は、最後の項目をそう書く書き方もあるので数えない。 */
const boundaryBefore = (tokens: readonly Token[], open: number): Boundary => {
  const before = tokens[open - 1];
  const joined = JOINERS.has(before?.surface.toLowerCase() ?? "");
  if (tokens[joined ? open - 2 : open - 1]?.surface === ";") return "semicolon";
  return !joined && WORD.test(before?.surface ?? "") ? "word" : "other";
};

/** 項目が (i) から順に並び、二つ目からの区切りが一つを除いてセミコロンなら、その一つの「(」の位置。無ければ undefined。 */
export const missingSeparatorAt = (tokens: readonly Token[]): number | undefined => {
  const markers = markersIn(tokens);
  if (markers.length < MIN_ITEMS || markers.some((marker, k) => marker.rank !== k)) return undefined;
  const rest = markers.slice(1).map((marker) => ({ open: marker.open, boundary: boundaryBefore(tokens, marker.open) }));
  const bare = rest.filter((item) => item.boundary === "word");
  const semicolons = rest.filter((item) => item.boundary === "semicolon");
  return bare.length === 1 && semicolons.length === rest.length - 1 ? bare[0]?.open : undefined;
};
