import type { Token } from "../plugin.ts";
import { openAsideVerbAt, type AsideLists } from "./agreement-aside.ts";
import { andCommaAt } from "./agreement-and-comma.ts";
import { subjectCommaAt } from "./agreement-comma.ts";
import { laterThanOfAt, type LaterThanLists } from "./agreement-later-than.ts";
import { articlePhraseAt, type ArticlePhrase } from "./agreement-article.ts";
import { bothOfThreeAt } from "./agreement-both.ts";
import { howeverSpliceAt } from "./agreement-however.ts";
import { missingSeparatorAt } from "./agreement-separator.ts";
import { joinedBySpace, slipOf, type Slip, type SlipFinder } from "./agreement-slip-shape.ts";

/** agreement-slip のうち、決まった句や区切りの形で見つけるもの（in absence of / no later than 30 days of / Each party, may）。 */

/** 句の slip が読む語彙表。 */
export type PhraseLists = { readonly article?: readonly ArticlePhrase[]; readonly laterThan?: LaterThanLists; readonly aside?: AsideLists };

const articleSlipAt = (source: string, tokens: readonly Token[], at: number, lists: PhraseLists): Slip | undefined => {
  const found = lists.article === undefined ? undefined : articlePhraseAt(tokens, at, lists.article);
  const span = found === undefined ? [] : tokens.slice(at, found.last + 2);
  const [first, last] = [span[0], span.at(-2)];
  if (found === undefined || first === undefined || last === undefined || !joinedBySpace(source, span)) return undefined;
  return { ...slipOf("article", source, first, last), verb: found.meant };
};

const deadlineSlipAt = (source: string, tokens: readonly Token[], at: number, lists: PhraseLists): Slip | undefined => {
  const found = lists.laterThan === undefined ? undefined : laterThanOfAt(tokens, at, lists.laterThan);
  const [first, unit, last] = found === undefined ? [] : [tokens[at], tokens[found.of - 1], tokens[found.of]];
  if (found === undefined || first === undefined || unit === undefined || last === undefined) return undefined;
  // A number in brackets (ten (10) days) is written without spaces; the words around it must still be plain text.
  if (!joinedBySpace(source, tokens.slice(at, found.leadEnd + 1)) || !joinedBySpace(source, [unit, last])) return undefined;
  return slipOf("deadline", source, first, last);
};

const commaSlipAt = (source: string, tokens: readonly Token[], at: number): Slip | undefined => {
  const [head, modal] = [tokens[at - 1], tokens[at + 1]];
  if (subjectCommaAt(tokens, at) === undefined || head === undefined || modal === undefined) return undefined;
  return slipOf("comma", source, head, modal);
};

const asideSlipAt = (source: string, tokens: readonly Token[], at: number, lists: PhraseLists): Slip | undefined => {
  const verbAt = lists.aside === undefined ? undefined : openAsideVerbAt(tokens, at, lists.aside);
  const [head, verb] = [tokens[at - 1], verbAt === undefined ? undefined : tokens[verbAt]];
  return head === undefined || verb === undefined ? undefined : slipOf("aside", source, head, verb);
};

const andCommaSlipAt = (source: string, tokens: readonly Token[], at: number): Slip | undefined => {
  const [first, last] = [tokens[at - 1], tokens[at + 2]];
  if (!andCommaAt(tokens, at) || first === undefined || last === undefined) return undefined;
  return slipOf("and-comma", source, first, last);
};

const bothSlipAt = (source: string, tokens: readonly Token[], at: number): Slip | undefined => {
  const andAt = bothOfThreeAt(tokens, at);
  const [first, last] = [tokens[at], andAt === undefined ? undefined : tokens[andAt]];
  return first === undefined || last === undefined ? undefined : slipOf("both", source, first, last);
};

const spliceSlipAt = (source: string, tokens: readonly Token[], at: number): Slip | undefined => {
  const [first, last] = [tokens[at - 2], tokens[at + 2]];
  if (!howeverSpliceAt(tokens, at) || first === undefined || last === undefined) return undefined;
  return slipOf("splice", source, first, last);
};

const separatorSlipAt = (source: string, tokens: readonly Token[], at: number): Slip | undefined => {
  if (tokens[at + 1]?.surface !== "(" || missingSeparatorAt(tokens) !== at + 1) return undefined;
  const [first, last] = [tokens[at], tokens[at + 3]];
  return first === undefined || last === undefined ? undefined : slipOf("separator", source, first, last);
};

/** 見つける順。 */
export const phraseSlipFinders: readonly SlipFinder<PhraseLists>[] = [
  articleSlipAt,
  deadlineSlipAt,
  commaSlipAt,
  andCommaSlipAt,
  bothSlipAt,
  spliceSlipAt,
  separatorSlipAt,
  asideSlipAt,
];
