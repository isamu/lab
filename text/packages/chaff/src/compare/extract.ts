import { lineStarts, placeOf } from "../position.ts";
import type { MarkdownNode } from "../markdown-node.ts";
import { spansOfType } from "../markdown-read.ts";
import type { Lexicon, ProseDocument, Span, StructurePatterns } from "../plugin.ts";
import { amountBreaks, type AmountBreak } from "./amount-breaks.ts";
import type { Atom, Extraction, Unread } from "./atom.ts";
import { clockTimes, type ClockTime } from "./clock-time.ts";
import { countedUnitReader, withCountedUnit, type UnitWords } from "./counted-unit.ts";
import { factTextOf, type FactText } from "./fact-text.ts";
import { codeAtoms, headingAtoms, urlAtoms } from "./markup-atoms.ts";
import { properNouns, readsProperNouns } from "./proper-nouns.ts";
import { factKey, seenTextOf, wholeSpanOf } from "./fact-key.ts";
import { smallLetterWords } from "./opened-words.ts";
import { matchAt, wordsPattern } from "./number-pattern.ts";
import { numberReader, type NumberInput, type NumberReader } from "./number-reading.ts";
import { readingText, type ReadingText } from "./reading-text.ts";
import { coversOffset, spanIndex, type SpanIndex } from "./spans.ts";
import { atomsOf, bareNumbers, footnotes, numericDates, quotations, spelledNumbers, teamNames, type TextInput } from "./text-atoms.ts";
import { treeFacts, type TreeFacts } from "./tree-atoms.ts";

export type ExtractInput = {
  readonly doc: ProseDocument;
  /** The Markdown tree, or undefined for a plain-text document. */
  readonly root: MarkdownNode | undefined;
  /** The language package's structure reader: numbers with units, dates and references come from it. */
  readonly structure: StructurePatterns | undefined;
  /** chaff.yaml's `names:`. */
  readonly names: readonly string[];
};

const NO_TREE_FACTS: TreeFacts = { atoms: () => [], taken: [], quantities: new Map() };

const STRUCTURE_KINDS = ["number", "date", "reference"] as const;

/** The kinds this document could not be fully read for. Each says why, so "nothing dropped" is never "nothing read". */
const unreadOf = (input: ExtractInput): Unread[] => [
  ...(input.structure === undefined ? STRUCTURE_KINDS.map((kind): Unread => ({ kind, reason: "no-structure" })) : []),
  ...(input.structure !== undefined && input.structure.dates === undefined ? [{ kind: "date", reason: "no-dates" } as const] : []),
  ...(readsProperNouns(input.doc) ? [] : [{ kind: "name", reason: "no-pos" } as const]),
  ...(input.root === undefined ? [{ kind: "code", reason: "plain-text" } as const] : []),
];

type Readers = { readonly facts: FactText; readonly text: TextInput; readonly lineOf: (offset: number) => number };

const wordsOf = (doc: ProseDocument, ids: readonly string[]): Lexicon => ids.flatMap((id) => doc.lexicons[id] ?? []);

/** The word right after a number, which may be its unit. */
const UNIT_WORD = /[ \t\u3000]?([A-Za-zＡ-Ｚａ-ｚ]+|\p{L}+)/uy;

const CAPITALS = /\p{Lu}/u;

const unitWords = (doc: ProseDocument): UnitWords => {
  // min may be the least amount (5 min, 10 max), so it says no unit.
  const limits = new Set(wordsOf(doc, ["unit-or-limit"]).map((entry) => entry.pattern));
  const unitsOf = (ids: readonly string[]): Lexicon => wordsOf(doc, ids).filter((entry) => !limits.has(entry.pattern));
  return {
    limits: [...wordsOf(doc, ["unit-or-limit"]), ...wordsOf(doc, ["unit-abbreviation"]).filter((entry) => limits.has(entry.pattern))],
    units: unitsOf(["unit-data", "unit-symbol", "measure-unit", "headcount-unit"]),
    names: wordsOf(doc, ["unit-name"]),
    abbreviations: unitsOf(["unit-abbreviation"]),
    currencies: wordsOf(doc, ["currency-notation"]).filter((entry) => entry.position === "after"),
    prefixes: wordsOf(doc, ["unit-prefix"]),
    shortWords: wordsOf(doc, ["unit-short-word"]),
    compounds: wordsOf(doc, ["unit-compound", "compound-counter"]),
  };
};

const amountBreaksIn = (input: ExtractInput, unitLength: (text: string) => number): readonly AmountBreak[] =>
  amountBreaks({
    root: input.root,
    source: input.doc.source,
    structure: input.structure,
    magnitudes: wordsOf(input.doc, ["amount-multiplier"]),
    magnitudeWords: wordsOf(input.doc, ["magnitude-word"]),
    approximateMarks: wordsOf(input.doc, ["approximate-number-mark"]),
    currencyWords: afterDigits(input.doc),
    unitSuffixes: unitSuffixes(input.doc),
    unitLength,
  });

/** The 以上 and 程度 behind a unit. */
const unitSuffixes = (doc: ProseDocument): Lexicon =>
  wordsOf(doc, ["count-hedge", "approximate-marker", "range-suffix"]).filter((entry) => entry.position !== "before");

/** 円 and dollars; the $ stands before its number. */
const afterDigits = (doc: ProseDocument): Lexicon => [
  ...wordsOf(doc, ["currency-word"]),
  ...wordsOf(doc, ["currency-notation"]).filter((entry) => entry.position === "after"),
];

/** Reads numbers in the prose as a reader sees it. taken: what the structure reader and the clock and date readers found. */
const numbersIn = (input: ExtractInput, facts: FactText, tree: TreeFacts, taken: SpanIndex): NumberReader => {
  const known = unitWords(input.doc);
  const unitOf = countedUnitReader(known);
  const spellings = new Set([...known.units, ...known.names, ...known.abbreviations].map((entry) => entry.pattern.normalize("NFKC")));
  const countedUnitAt = (text: string, at: number): { readonly name: string; readonly end: number } | undefined => {
    const word = matchAt(UNIT_WORD, text, at);
    const found = unitOf(word?.[1] ?? "");
    return word === null || found === undefined ? undefined : { name: found.name, end: at + word[0].length - (word[1] ?? "").length + found.length };
  };
  const paragraphs = input.root === undefined ? undefined : spanIndex(spansOfType(input.root, "paragraph"));
  const readingOver = (breaks: readonly AmountBreak[]): ReadingText => {
    const breakEnds = new Map(breaks.map(({ tag }) => [tag.start, tag.end]));
    return readingText({
      ...facts,
      blanked: facts.opaque.filter((span) => breakEnds.get(span.start) !== span.end),
      // A break inside an amount is seen as one space.
      unseen: [...facts.unseen, ...facts.linkMarks, ...breaks.flatMap(({ unseen }) => unseen)],
      paragraphs,
    });
  };
  const numbers: Omit<NumberInput, "reading"> = {
    source: input.doc.source,
    structure: input.structure,
    quantities: tree.quantities,
    isTaken: (start) => coversOffset(taken, start),
    wordEnds: new Map(input.doc.sentences.flatMap((sentence) => (sentence.tokens ?? []).map((token) => [token.span.start, token.span.end] as const))),
    countedUnitAt,
    isRespelledUnit: (word) => CAPITALS.test(word) && !spellings.has(word.normalize("NFKC")),
    words: {
      joiners: wordsOf(input.doc, ["range-connector", "quantity-range-word", "quantity-joining-word"]),
      magnitudes: wordsOf(input.doc, ["amount-multiplier"]),
      letters: wordsOf(input.doc, ["amount-letter-scale"]),
      scaleSuffixes: wordsOf(input.doc, ["magnitude-suffix"]),
      continuations: wordsOf(input.doc, ["amount-continuation"]),
      currencies: wordsOf(input.doc, ["currency-notation"]),
      currencyWords: wordsOf(input.doc, ["currency-word"]),
      currencyLeads: wordsOf(input.doc, ["currency-lead"]),
      unitAbbreviations: wordsOf(input.doc, ["unit-abbreviation"]),
      unitsOrWords: wordsOf(input.doc, ["unit-or-word"]),
      rangeFrames: wordsOf(input.doc, ["quantity-range-frame"]),
      compoundCounters: wordsOf(input.doc, ["compound-counter"]),
      unitSuffixes: unitSuffixes(input.doc),
      ordinalPrefixes: wordsOf(input.doc, ["ordinal-prefix"]),
      approximateMarks: wordsOf(input.doc, ["approximate-number-mark"]),
      numberLabels: wordsOf(input.doc, ["numbered-label"]),
      numberNames: wordsOf(input.doc, ["number-name"]),
      excessMarks: wordsOf(input.doc, ["quantity-excess-mark"]),
    },
  };
  const limits = new RegExp(`(?:${wordsPattern(wordsOf(input.doc, ["unit-or-limit"]).map((entry) => entry.pattern))})`, "uy");
  const breaks = amountBreaksIn(input, (text) => countedUnitAt(text, 0)?.end ?? matchAt(limits, text, 0)?.[0].length ?? 0);
  return numberReader({ ...numbers, reading: readingOver(breaks) });
};

/** &#160; in Markdown is a character, not the number 160. */
const CHARACTER_REFERENCE = /&#(?:\d+|x[0-9a-f]+);/giu;

const characterReferences = (text: string): Span[] =>
  [...text.matchAll(CHARACTER_REFERENCE)].map((match) => ({ start: match.index, end: match.index + match[0].length }));

/** Facts read from the prose itself, the structure reader's first. Each reader skips what an earlier one took, so one figure is one fact. */
const proseFacts = (input: ExtractInput, readers: Readers, tree: TreeFacts, times: readonly ClockTime[]): Atom[] => {
  const { facts, text, lineOf } = readers;
  const marks = footnotes(facts.codeless);
  const dates = numericDates(facts.text, spanIndex([...tree.taken, ...times]));
  const seen = seenTextOf(facts.text, facts.unseen);
  const names = teamNames(seen.text, input.names).map((found) => wholeSpanOf(seen, found));
  const taken = [...tree.taken, ...times, ...marks, ...dates];
  const references = input.root === undefined ? [] : characterReferences(facts.text);
  const numbers = numbersIn(input, facts, tree, spanIndex(taken));
  return [
    ...tree.atoms(numbers),
    ...atomsOf(times, "time", text),
    ...atomsOf(dates, "date", text),
    ...atomsOf(marks, "footnote", text),
    ...atomsOf(names, "name", text),
    ...bareNumbers(text, spanIndex([...taken, ...facts.listMarkers, ...references]), numbers.bare),
    ...spelledNumbers(text, spanIndex([...taken, ...facts.blanked]), numbers.spelled),
    ...quotations(text, facts.unseen),
    // "April" in a date and "Section" in a reference are read with them, not again as names.
    ...properNouns({
      doc: input.doc,
      taken: spanIndex([...taken, ...names, ...facts.blanked]),
      scaleWords: spanIndex(numbers.scaleWords),
      lineOf,
      unseen: facts.unseen,
    }),
  ];
};

const structureFacts = (input: ExtractInput, facts: FactText, times: readonly Span[], lineOf: (offset: number) => number): TreeFacts => {
  const tree = input.doc.structure;
  return tree === undefined ? NO_TREE_FACTS : treeFacts({ tree, source: input.doc.source, blanked: facts.blanked, times: spanIndex(times), lineOf });
};

/** Every fact atom of one document, and the kinds it could not be fully read for. */
export const extractFacts = (input: ExtractInput): Extraction => {
  const source = input.doc.source;
  const starts = lineStarts(source);
  const lineOf = (offset: number): number => placeOf(starts, offset).line;
  const facts = factTextOf(source, input.root);
  const text = { text: facts.text, source, lineOf };
  const times = clockTimes(facts.text);
  const tree = structureFacts(input, facts, times, lineOf);
  const atoms = [
    ...proseFacts(input, { facts, text, lineOf }, tree, times),
    ...urlAtoms(input.doc.markup, facts.bareUrls, lineOf),
    ...(input.root === undefined ? [] : codeAtoms(input.root, lineOf)),
    ...headingAtoms(input.doc.markup, lineOf),
  ];
  return {
    atoms: atoms.map(withCountedUnit(unitWords(input.doc))),
    unread: unreadOf(input),
    nameText: factKey(facts.text, { start: 0, end: source.length }, facts.unseen),
    lowerCase: smallLetterWords(facts.text),
  };
};
