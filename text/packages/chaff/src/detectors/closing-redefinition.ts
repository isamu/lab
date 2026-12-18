import type { Lexicon, LexiconEntry, ProseDocument, Sentence } from "../plugin.ts";
import { entryCloses } from "./lexicon-match.ts";

/** The word list's group for how a definition ends (ための道具です). */
const REDEFINES = "redefines";

/** The group of the parallel-definition word list that holds the particle marking the topic (は). */
const TOPIC = "topic";

const TOPIC_WORD = new Set(["NOUN", "PROPN"]);

const inGroup = (lexicon: Lexicon, group: string): readonly LexiconEntry[] => lexicon.filter((entry) => entry.group === group);

/** Whether the sentence names a topic: its first topic particle stands right after a noun (在庫表は). */
const namesTopic = (sentence: Sentence, particles: readonly LexiconEntry[]): boolean => {
  const tokens = (sentence.tokens ?? []).filter((token) => token.surface.trim() !== "");
  const at = tokens.findIndex((token) => particles.some((particle) => particle.pattern === token.surface));
  return TOPIC_WORD.has(tokens[at - 1]?.pos ?? "");
};

const inList = (doc: ProseDocument, sentence: Sentence): boolean =>
  sentence.listItem === true || doc.listSpans.some((span) => span.start <= sentence.span.start && sentence.span.start < span.end);

const closesText = (heading: string, headings: Lexicon): boolean =>
  headings.some((entry) => entry.position === "after" && heading.trim().startsWith(entry.pattern));

/**
 * The first sentence of a summary (まとめ) when it defines the topic again (在庫表は、棚の数を確かめるための道具です). The body has
 * already said what the thing is, so the sentence gives the reader nothing to take away. Needs parts of speech.
 */
export const redefiningSummary = (doc: ProseDocument, lexicon: Lexicon): { sentence: Sentence; matched: string } | undefined => {
  const last = doc.sections.length > 1 ? doc.sections.at(-1) : undefined;
  const sentence = last?.firstSentence;
  if (
    last === undefined ||
    sentence === undefined ||
    inList(doc, sentence) ||
    !closesText(last.unlabeledHeading ?? last.heading, doc.lexicons["bookend-heading"] ?? [])
  )
    return undefined;
  const ending = inGroup(lexicon, REDEFINES).find((entry) => entryCloses(sentence, entry));
  return ending === undefined || !namesTopic(sentence, inGroup(doc.lexicons["parallel-definition"] ?? [], TOPIC))
    ? undefined
    : { sentence, matched: ending.pattern };
};
