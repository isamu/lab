import type { Lexicon, Token } from "../plugin.ts";

/**
 * no later than と期間の後ろの、限定詞の前の of（no later than 30 days of the start date）。within 30 days of から書き換えて
 * after に直し忘れた跡。of の後ろが限定詞の無い名詞（five years of service）なら、期間の中身を言う of かもしれない。
 */

export type LaterThanLists = { readonly leads: readonly (readonly string[])[]; readonly qualifier: ReadonlySet<string>; readonly unit: ReadonlySet<string> };

export const laterThanListsOf = (lexicon: Lexicon | undefined): LaterThanLists => {
  const inGroup = (group: string): readonly string[] => (lexicon ?? []).filter((entry) => entry.group === group).map((entry) => entry.pattern.toLowerCase());
  return { leads: inGroup("lead").map((lead) => lead.split(/\s+/u)), qualifier: new Set(inGroup("qualifier")), unit: new Set(inGroup("unit")) };
};

const lower = (token: Token | undefined): string => token?.surface.toLowerCase() ?? "";

/** 数とその括弧書き（thirty (30)）。 */
const isCount = (token: Token | undefined): boolean => token?.pos === "NUM" || token?.surface === "(" || token?.surface === ")";

const isDeterminer = (token: Token | undefined): boolean => token?.pos === "DET" || token?.features?.["Poss"] === "Yes";

const skip = (tokens: readonly Token[], from: number, keep: (token: Token | undefined) => boolean): number =>
  keep(tokens[from]) ? skip(tokens, from + 1, keep) : from;

/** at から始まる slip の、期限を開く語の終わり（no later than の than）と of の位置。無ければ undefined。 */
export const laterThanOfAt = (tokens: readonly Token[], at: number, lists: LaterThanLists): { leadEnd: number; of: number } | undefined => {
  const lead = lists.leads.find((words) => words.every((word, k) => lower(tokens[at + k]) === word));
  if (lead === undefined || tokens[at + lead.length]?.pos !== "NUM") return undefined;
  const unitAt = skip(tokens, skip(tokens, at + lead.length, isCount), (token) => lists.qualifier.has(lower(token)));
  if (!lists.unit.has(lower(tokens[unitAt])) || lower(tokens[unitAt + 1]) !== "of") return undefined;
  return isDeterminer(tokens[unitAt + 2]) ? { leadEnd: at + lead.length - 1, of: unitAt + 1 } : undefined;
};
