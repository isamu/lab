import type { ProseDocument, Token } from "../plugin.ts";

const PROPER_NOUN = "PROPN";
const PUNCTUATION = "PUNCT";
const LABEL_END = /[:：]$/u;

const formOf = (token: Token | undefined): string => token?.features?.["OrdinaryForm"] ?? "";

const endsLabel = (token: Token | undefined): boolean => LABEL_END.test(token?.surface ?? "");

/** A list's label (Pros) standing as one: alone on its line, or before a colon. */
const isStandingLabel = (tokens: readonly Token[], at: number): boolean => {
  if (formOf(tokens[at]) !== "ListLabel") return false;
  return endsLabel(tokens[at + 1]) || tokens.every((token, index) => index === at || token.pos === PUNCTUATION);
};

const startsWhere = (doc: ProseDocument, holds: (tokens: readonly Token[], at: number) => boolean): ReadonlySet<number> =>
  new Set(
    doc.sentences.flatMap(({ tokens = [] }) => tokens.flatMap((token, at) => (token.pos === PROPER_NOUN && holds(tokens, at) ? [token.span.start] : []))),
  );

/** Where a form no one is named by was tagged as a name: a contraction (You're), a list's label (Pros). */
export const neverNameStarts = (doc: ProseDocument): ReadonlySet<number> =>
  startsWhere(doc, (tokens, at) => formOf(tokens[at]) === "Contraction" || isStandingLabel(tokens, at));

/** Where a name stands at a place that gives any word a capital: first in its sentence, or first after a label (Cons: Ongoing costs). */
export const openingNameStarts = (doc: ProseDocument): ReadonlySet<number> =>
  new Set([
    ...doc.sentences.flatMap(({ tokens = [] }) => tokens.find((token) => token.pos !== PUNCTUATION)?.span.start ?? []),
    ...startsWhere(doc, (tokens, at) => endsLabel(tokens[at - 1])),
  ]);
