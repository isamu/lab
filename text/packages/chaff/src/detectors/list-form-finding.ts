import type { Finding, Sentence, Token } from "../plugin.ts";
import type { Axis } from "./list-parallel.ts";

// list-item-form-mix findings, and an item opening with a gerund and its object among imperative items (Building a search page). Pure.

const GERUND_OBJECT_POS: ReadonlySet<string> = new Set(["DET", "NOUN", "PROPN", "ADJ", "NUM"]);
const NOT_WORD_POS: ReadonlySet<string> = new Set(["PUNCT", "SYM", "X"]);
const PERCENT = 100;

/** A gerund with its object right after it (Building a search page): a duty written in another form than the imperatives around it. */
const opensWithGerundOfObject = (sentences: readonly Sentence[]): boolean => {
  const [first, next] = (sentences[0]?.tokens ?? []).filter((token) => !NOT_WORD_POS.has(token.pos));
  const isGerund = first?.pos === "VERB" && first.features?.["VerbForm"] === "Ger";
  return isGerund && next !== undefined && GERUND_OBJECT_POS.has(next.pos) && !isSubjectOfOwnVerb(sentences[0]?.tokens ?? []);
};

const CLAUSE_OPENERS: ReadonlySet<string> = new Set(["that", "which", "who", "whom", "whose", "where", "when"]);

/** An inflected verb or an auxiliary (requires, will) after the gerund phrase and before any clause of its own: the gerund is its subject. */
const isSubjectOfOwnVerb = (tokens: readonly Token[]): boolean => {
  const end = tokens.findIndex((token, at) => at > 0 && (token.pos === "PUNCT" || token.pos === "SCONJ" || CLAUSE_OPENERS.has(token.surface.toLowerCase())));
  const isPredicate = (token: Token): boolean =>
    token.pos === "AUX" ||
    (token.pos === "VERB" && token.features?.["VerbForm"] === undefined && token.lemma !== undefined && token.lemma !== token.surface.toLowerCase());
  return tokens.slice(1, end === -1 ? tokens.length : end).some(isPredicate);
};

/**
 * The gerund items of a list whose most common head is the imperative, when they are few enough to be the odd ones out.
 * `imperatives` says, for each item judged on the head axis, whether it opens with a verb. A gerund is neither form on its
 * own (Recovering from an illness among noun phrases), so only a list the imperatives lead reads it.
 */
export const gerundsAmongImperatives = (
  judged: readonly (readonly Sentence[])[],
  imperatives: readonly boolean[],
  limitPercent: number,
): (readonly Sentence[])[] => {
  const gerunds = judged.filter(opensWithGerundOfObject);
  const verbs = imperatives.filter(Boolean).length;
  const others = imperatives.length - verbs;
  const of = imperatives.length + gerunds.length;
  const isOdd = gerunds.length > 0 && verbs > others && verbs > gerunds.length && gerunds.length * PERCENT <= limitPercent * of;
  return isOdd ? gerunds : [];
};

export type Item = { readonly sentences: readonly Sentence[]; readonly form: string };

export const findingOf = (axis: Axis, item: Item, count: number, of: number, limit: number): Finding => {
  const first = item.sentences[0];
  return {
    rule: "list-item-form-mix",
    severity: "info",
    line: 0,
    column: 0,
    quote: first?.text.trim() ?? "",
    values: { written: first?.text.trim() ?? "", count, of, limit, offset: first?.span.start ?? 0 },
    variant: `${axis}-${item.form}`,
  };
};

/** The findings for the gerund items among imperatives, counted with the items judged on the head axis. */
export const gerundFindings = (judged: readonly (readonly Sentence[])[], items: readonly Item[], limitPercent: number): Finding[] => {
  const gerunds = gerundsAmongImperatives(
    judged,
    items.map((item) => item.form === "verb"),
    limitPercent,
  );
  return gerunds.map((sentences) => findingOf("head", { sentences, form: "gerund" }, gerunds.length, items.length + gerunds.length, limitPercent));
};
