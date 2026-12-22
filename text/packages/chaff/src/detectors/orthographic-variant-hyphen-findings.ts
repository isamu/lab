import type { Finding, ProseDocument } from "../plugin.ts";
import { headingSentences } from "./heading-sentences.ts";
import { numberHyphens, verbHyphens, type NumberWords, type VerbFrame } from "./orthographic-variant-hyphen.ts";
import { spacedAttributives } from "./orthographic-variant-attributive.ts";

const VERB_FRAME = "orthographic-variant-verb-frame";

const groupOf = (doc: ProseDocument, id: string, group: string): string[] =>
  (doc.lexicons[id] ?? []).filter((entry) => entry.group === group).map((entry) => entry.pattern);

const verbFrameOf = (doc: ProseDocument): VerbFrame => ({
  leads: groupOf(doc, VERB_FRAME, "lead"),
  modals: groupOf(doc, VERB_FRAME, "modal"),
  pronouns: (doc.lexicons["subject-pronoun"] ?? []).map((entry) => entry.pattern),
  particles: groupOf(doc, VERB_FRAME, "particle"),
});

const numberWordsOf = (doc: ProseDocument): NumberWords => ({
  digits: groupOf(doc, "number-word", "digit"),
  places: [...groupOf(doc, "number-word", "place"), ...groupOf(doc, "number-word", "scale")],
});

/** Hyphens placed against a spelling rule, in sentences and headings: a phrasal verb spelled as its noun, a number word hyphened to hundred. */
export const hyphenFindings = (doc: ProseDocument): Finding[] => {
  const frame = verbFrameOf(doc);
  const numbers = numberWordsOf(doc);
  return [...doc.sentences, ...headingSentences(doc)].flatMap((sentence) =>
    [...verbHyphens(sentence.text, frame), ...numberHyphens(sentence.text, numbers)].map((slip): Finding => ({
      rule: "",
      severity: "info",
      line: 0,
      column: 0,
      quote: sentence.text.trim(),
      values: { written: slip.written, other: slip.other, offset: sentence.span.start + slip.index },
      variant: slip.kind,
    })),
  );
};

const NOUN_TAGS: ReadonlySet<string> = new Set(["NOUN", "PROPN"]);

/** A compound hyphened before its noun elsewhere, spaced once in that place ("a tax exempt shop"). */
export const attributiveFindings = (doc: ProseDocument): Finding[] => {
  const determiners = (doc.lexicons["orthographic-variant-determiner"] ?? []).map((entry) => entry.pattern);
  const sentences = doc.sentences.map((sentence) => ({
    text: sentence.text,
    start: sentence.span.start,
    nouns: new Set((sentence.tokens ?? []).filter((token) => NOUN_TAGS.has(token.pos)).map((token) => token.span.start)),
  }));
  return spacedAttributives(sentences, determiners).map((slip): Finding => {
    const sentence = doc.sentences.find((candidate) => candidate.span.start <= slip.index && slip.index < candidate.span.end);
    return {
      rule: "",
      severity: "info",
      line: 0,
      column: 0,
      quote: sentence?.text.trim() ?? slip.written,
      values: { written: slip.written, other: slip.other, count: slip.count, offset: slip.index },
      variant: "attributive",
    };
  });
};
