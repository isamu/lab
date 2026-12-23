import type { ProseDocument, Span, Token } from "../plugin.ts";
import type { Atom } from "./atom.ts";
import { overlapsAny, type SpanIndex } from "./spans.ts";
import { factKey } from "./fact-key.ts";
import { neverNameStarts, openingNameStarts } from "./opening-words.ts";

const PROPER_NOUN = "PROPN";

/** Two proper nouns with at most one space between them are one name: New York, 日本 銀行. */
const MAX_GAP = 1;

type Run = Span & { readonly words: number };

const joins = (run: Run | undefined, token: Token, text: string): run is Run =>
  run !== undefined && token.span.start - run.end <= MAX_GAP && text.slice(run.end, token.span.start).trim() === "";

/** Adjacent proper nouns, each run one name. apart: words that are no part of one. */
const runsOf = (tokens: readonly Token[], text: string, apart: SpanIndex): Run[] =>
  tokens.reduce<Run[]>((runs, token) => {
    if (token.pos !== PROPER_NOUN || overlapsAny(apart, token.span)) return runs;
    const last = runs.at(-1);
    if (joins(last, token, text)) runs[runs.length - 1] = { start: last.start, end: token.span.end, words: last.words + 1 };
    else runs.push({ start: token.span.start, end: token.span.end, words: 1 });
    return runs;
  }, []);

/** Words written in lower case. A capitalised word the same document also writes this way is a common word that began a sentence. */
const LOWER_CASE_WORD = /(?<![\p{L}\p{M}])\p{Ll}[\p{L}\p{M}]*/gu;

const lowerCaseWords = (source: string): ReadonlySet<string> => new Set(source.match(LOWER_CASE_WORD) ?? []);

export const withLowerFirst = (word: string): string => `${word.charAt(0).toLowerCase()}${word.slice(1)}`;

/** A one-word name the document also writes in lower case ("Scammers" opening a sentence, "scammers" elsewhere). */
const isCommonWord = (run: Run, written: string, lowerCase: ReadonlySet<string>): boolean => {
  const lowered = withLowerFirst(written);
  return run.words === 1 && lowered !== written && lowerCase.has(lowered);
};

export type NounInput = {
  readonly doc: ProseDocument;
  /** Facts other readers took and what is not prose: a proper noun inside one is read as that, not again here. */
  readonly taken: SpanIndex;
  /** The M of $2M: part of a number, so not of the name after it ($2M Acme stock). */
  readonly scaleWords: SpanIndex;
  readonly lineOf: (offset: number) => number;
  /** What a reader never sees (FactText.unseen): a line break inside a name does not make another name. */
  readonly unseen: readonly Span[];
};

/** Whether the language package tagged parts of speech: without them, a document with sentences has no proper nouns to read. */
export const readsProperNouns = (doc: ProseDocument): boolean => doc.sentences.length === 0 || doc.sentences.some((sentence) => sentence.tokens !== undefined);

/**
 * Proper nouns as the part-of-speech tagger reads them in sentences. Headings are left out: they are compared as
 * headings, may be reworded, and a title-case heading makes every word look like a name.
 */
export const properNouns = (input: NounInput): Atom[] => {
  const { source } = input.doc;
  const neverNames = neverNameStarts(input.doc);
  const openings = openingNameStarts(input.doc);
  return nameSpans(input.doc, input.scaleWords).flatMap((run): Atom[] => {
    const isOneWord = run.words === 1;
    if (overlapsAny(input.taken, run) || (isOneWord && neverNames.has(run.start))) return [];
    const atom: Atom = { kind: "name", key: factKey(source, run, input.unseen), text: source.slice(run.start, run.end), line: input.lineOf(run.start) };
    return [isOneWord && openings.has(run.start) ? { ...atom, opens: true } : atom];
  });
};

/** Where the tagger's proper nouns are written, each run of them one name, without the common words that began a sentence. */
export const nameSpans = (doc: ProseDocument, apart: SpanIndex = []): Run[] => {
  const lowerCase = lowerCaseWords(doc.source);
  return doc.sentences.flatMap((sentence) =>
    runsOf(sentence.tokens ?? [], doc.source, apart).filter((run) => !isCommonWord(run, doc.source.slice(run.start, run.end), lowerCase)),
  );
};
