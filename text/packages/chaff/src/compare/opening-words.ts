import type { ProseDocument, Token } from "../plugin.ts";

const PROPER_NOUN = "PROPN";
const PUNCTUATION = "PUNCT";
const LABEL_END = /[:：]$/u;

const formOf = (token: Token | undefined): string => token?.features?.["OrdinaryForm"] ?? "";

const endsLabel = (token: Token | undefined): boolean => LABEL_END.test(token?.surface ?? "");

const ONLY_MARKS_BEFORE = /^[ \t>*_+-]*$/u;
const LABEL_ENDS_HERE = /^[*_]*[ \t]*(?:[:：]|\r?\n|$)/u;

/** A list's label (Pros) standing as one: first on its line, and alone there or before a colon. "We hired Pros: …" names someone. */
const isStandingLabel = (token: Token | undefined, source: string): boolean => {
  if (token === undefined || formOf(token) !== "ListLabel") return false;
  const lineStart = source.lastIndexOf("\n", token.span.start - 1) + 1;
  return ONLY_MARKS_BEFORE.test(source.slice(lineStart, token.span.start)) && LABEL_ENDS_HERE.test(source.slice(token.span.end));
};

const startsWhere = (doc: ProseDocument, holds: (tokens: readonly Token[], at: number) => boolean): ReadonlySet<number> =>
  new Set(
    doc.sentences.flatMap(({ tokens = [] }) => tokens.flatMap((token, at) => (token.pos === PROPER_NOUN && holds(tokens, at) ? [token.span.start] : []))),
  );

/** Where a form no one is named by was tagged as a name: a contraction (You're), a list's label (Pros). */
export const neverNameStarts = (doc: ProseDocument): ReadonlySet<number> =>
  startsWhere(doc, (tokens, at) => formOf(tokens[at]) === "Contraction" || isStandingLabel(tokens[at], doc.source));

/** Where a name stands at a place that gives any word a capital: first in its sentence, or first after a label (Cons: Ongoing costs). */
export const openingNameStarts = (doc: ProseDocument): ReadonlySet<number> =>
  new Set([
    ...doc.sentences.flatMap(({ tokens = [] }) => tokens.find((token) => token.pos !== PUNCTUATION)?.span.start ?? []),
    ...startsWhere(doc, (tokens, at) => endsLabel(tokens[at - 1])),
  ]);
