import type { Detector, Finding, Sentence, Token } from "../plugin.ts";
import { proseText } from "../measure.ts";
import { quotedSpans } from "../quoted-span.ts";
import { literalCues, withoutLiteralQuotes } from "../literal-quote.ts";
import { bracketDepth, clauseCount } from "../sentence-load.ts";
import { withoutWordBrackets } from "../bracket-annotation.ts";
import { withoutQuotedOpeners } from "../quoted-opener.ts";
import { withoutCitedTitles } from "../cited-title.ts";

const findingOf = (sentence: Sentence, count: number, limit: number): Finding => ({
  rule: "",
  severity: "info",
  line: 0,
  column: 0,
  quote: proseText(sentence),
  values: { count, limit, offset: sentence.span.start },
});

/** Each sentence whose measure is over the limit. A sentence the measure cannot read (undefined) is left alone. */
export const overLimit =
  (measure: (sentence: Sentence) => number | undefined): Detector =>
  (doc, options): Finding[] =>
    doc.sentences.flatMap((sentence) => {
      const count = measure(sentence);
      return count === undefined || count <= options.limit ? [] : [findingOf(sentence, count, options.limit)];
    });

/** Which characters of the text are inside a quotation, marked once so each token is a lookup rather than a scan of every quote. */
const quotedMask = (text: string): Uint8Array => {
  const mask = new Uint8Array(text.length);
  quotedSpans(text).forEach((span) => mask.fill(1, span.start, span.end));
  return mask;
};

/** The sentence's tokens outside quotations in 「」『』: a quoted title or remark is one noun to the sentence, whatever it holds. */
export const ownTokens = (sentence: Sentence): Token[] => {
  const mask = quotedMask(sentence.text);
  const inQuote = (token: Token): boolean => mask[token.span.start - sentence.span.start] === 1 && mask[token.span.end - 1 - sentence.span.start] === 1;
  return (sentence.tokens ?? []).filter((token) => !inQuote(token));
};

/**
 * Brackets inside brackets: 「（注（a）参照）」. The depth is read from the text, so it works in every language. A quotation of a
 * string to type as it stands (件名に「応募（総務課）」と記載) counts as one bracket: its own brackets cannot be taken out. A bracket
 * written as part of a word (the reading in 拓（ひら）く, the note in 栄養教諭（仮称）, a subsection mark in § 1813(h), a letter
 * altered in “[A] musical”) is not counted at all (bracket-annotation.ts).
 */
export const bracketNesting: Detector = (doc, options) => {
  const cues = literalCues(doc.lexicons["literal-quote-cue"] ?? []);
  const annotations = (doc.lexicons["bracket-annotation"] ?? []).map((entry) => entry.pattern);
  const ownBrackets = (sentence: Sentence): string => {
    const text = withoutCitedTitles(sentence.text, doc.source.slice(sentence.span.start, sentence.span.end));
    return withoutWordBrackets(withoutLiteralQuotes(withoutQuotedOpeners(text), cues), annotations);
  };
  return overLimit((sentence) => bracketDepth(ownBrackets(sentence)))(doc, options);
};

const PHRASE_PARTICLE_LEXICON = "verb-phrase-particle";
const PROHIBITION_LEXICON = "te-prohibition-predicate";
const PERMISSION_LEXICON = "te-permission-predicate";
const HELPER_LEXICON = "te-helper-verb";
const COPULA_LEXICON = "clause-closing-copula";
const LINKED_VERB_LEXICON = "te-linked-verb";
const CONJUNCTIVE_PHRASE_LEXICON = "conjunctive-phrase";
const JOINING_PARTICLE_LEXICON = "clause-joining-particle";
const RESUMPTIVE_LEXICON = "resumptive-determiner";
const PURPOSE_LEXICON = "clause-purpose-form";

/** Clauses chained in one sentence (調べて、まとめ、報告したが、返事がないので、…). Needs the language's tokens. */
export const clauseChain: Detector = (doc, options) => {
  const words = {
    phraseParticles: (doc.lexicons[PHRASE_PARTICLE_LEXICON] ?? []).map((entry) => entry.pattern),
    prohibitions: (doc.lexicons[PROHIBITION_LEXICON] ?? []).map((entry) => entry.pattern),
    permissions: (doc.lexicons[PERMISSION_LEXICON] ?? []).map((entry) => entry.pattern),
    helpers: (doc.lexicons[HELPER_LEXICON] ?? []).map((entry) => entry.pattern),
    copulas: (doc.lexicons[COPULA_LEXICON] ?? []).map((entry) => entry.pattern),
    linkedVerbs: (doc.lexicons[LINKED_VERB_LEXICON] ?? []).map((entry) => entry.pattern),
    conjunctivePhrases: (doc.lexicons[CONJUNCTIVE_PHRASE_LEXICON] ?? []).map((entry) => entry.pattern),
    joiningParticles: (doc.lexicons[JOINING_PARTICLE_LEXICON] ?? []).map((entry) => entry.pattern),
    resumptives: (doc.lexicons[RESUMPTIVE_LEXICON] ?? []).map((entry) => entry.pattern),
    purposes: (doc.lexicons[PURPOSE_LEXICON] ?? []).map((entry) => entry.pattern),
  };
  return overLimit((sentence) => (sentence.tokens === undefined ? undefined : clauseCount(ownTokens(sentence), words)))(doc, options);
};
