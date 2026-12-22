import type { Detector, DetectorOptions, Finding, LengthUnit, Lexicon, ProseDocument, Sentence, Span, Token } from "../plugin.ts";
import { escapeRegExp } from "../orthography.ts";
import { isWithinAny, quotedIn } from "../quoted-span.ts";
import { entryOpens } from "./lexicon-match.ts";
import { laterAlternatives, laterJoined } from "../alternative-words.ts";
import { isContrastiveGa } from "./adversative-ga.ts";
import { isFlattenedTable } from "./sentence-parts.ts";
import { bareListCommas } from "./bare-word-list.ts";
import { numberedListCommas } from "./numbered-list-commas.ts";
import { asideCommas, emptyItemCommas, seriesCommas } from "./series-commas.ts";
import { itemSemicolons, largestPiece } from "./sentence-pieces.ts";
import { runOnSeriesCommas } from "./series-run-on.ts";
import { bareVerbRowCommas } from "./bare-verb-row.ts";
import { singleQuotedCommas } from "./single-quoted-commas.ts";
import { instrumentDetailCommas } from "./instrument-detail-commas.ts";
import { ENUMERATED_ITEM_LEXICON } from "./enumerated-items.ts";
import { largestListPart } from "./semicolon-list.ts";
import { definedTerms } from "../structure/definition-use.ts";

type TokenTest = (token: Token, at: number, tokens: readonly Token[]) => boolean;

const wordsOf = (lexicon: Lexicon | undefined): ReadonlySet<string> => new Set((lexicon ?? []).map((entry) => entry.pattern));

/** The terms whose counted word belongs to the term itself (電磁的方法), not to the writer's style. */
export const FIXED_TERM_LEXICON = "teki-fixed-term";

/** Where the sentence holds one of the terms, in the document's coordinates. */
const termSpans = (sentence: Sentence, terms: readonly string[]): Span[] =>
  terms.flatMap((term) =>
    [...sentence.text.matchAll(new RegExp(escapeRegExp(term), "gu"))].map((match) => ({
      start: sentence.span.start + match.index,
      end: sentence.span.start + match.index + term.length,
    })),
  );

/**
 * The tokens of a sentence that pass the test, outside anything quoted in 「」『』 and outside the fixed terms: neither a
 * quotation nor a term the law defines (電磁的方法) is the writer's to rephrase.
 */
const countedTokens = (sentence: Sentence, test: TokenTest, fixedTerms: readonly string[]): Token[] => {
  const kept = [...quotedIn(sentence), ...termSpans(sentence, fixedTerms)];
  return (sentence.tokens ?? []).filter((token, at, tokens) => test(token, at, tokens) && !isWithinAny(kept, token.span));
};

const findingOf = (sentence: Sentence, counted: readonly Token[], limit: number): Finding => ({
  rule: "",
  severity: "info",
  line: 0,
  column: 0,
  quote: sentence.text.trim(),
  values: { word: counted[0]?.surface ?? "", count: counted.length, limit, offset: sentence.span.start },
});

type PieceOf = (sentence: Sentence, counted: readonly Token[]) => readonly Token[];

const sentencesOver = (doc: ProseDocument, limit: number, test: TokenTest, fixedTerms: Lexicon = [], pieceOf: PieceOf = (_, counted) => counted): Finding[] =>
  doc.sentences.flatMap((sentence) => {
    const counted = pieceOf(
      sentence,
      countedTokens(
        sentence,
        test,
        fixedTerms.map((entry) => entry.pattern),
      ),
    );
    return counted.length > limit ? [findingOf(sentence, counted, limit)] : [];
  });

/** The counted words that only repeat the point of the one before: a later option of a choice, a later half of a joined pair. */
const laterOfOnePoint = (tokens: readonly Token[], counted: readonly number[]): ReadonlySet<number> =>
  new Set([...laterAlternatives(tokens, counted), ...laterJoined(tokens, counted)]);

/** A mark that opens an item with a circled number (③): an item of a list written inside the sentence. */
const CIRCLED_ITEM = /^[①-⒇❶-❿]/u;

/** The counted tokens of the sentence's largest part, the sentence cut before each circled item mark (①Credit：…、②…). */
const largestItem = (sentence: Sentence, counted: readonly Token[]): readonly Token[] =>
  largestPiece(
    counted,
    (sentence.tokens ?? []).filter((token) => CIRCLED_ITEM.test(token.surface)).map((token) => token.span.start),
  );

/**
 * The terms the document defines (「効果的な技術的保護手段」とは…) that hold one of the counted words. The word belongs to the
 * term, which the document uses as it defined it, not to the writer's style.
 */
const termsHolding = (doc: ProseDocument, words: ReadonlySet<string>): readonly string[] =>
  (doc.structure === undefined ? [] : definedTerms(doc.structure)).map(({ term }) => term).filter((term) => [...words].some((word) => term.includes(word)));

/**
 * A sentence holding more than limit tokens written as one of the lexicon's words (the suffix 的). The options of one choice
 * (連続的か断続的か、一時的) and a joined pair (信仰的主観的) count once: each names one point. A list written inside the sentence
 * (①…、②…) is counted item by item, as each item is a point of its own. A table a converter flattened into one sentence
 * is cells, not the writer's sentence (the same 経常的 in each row).
 */
export const sentenceWordCount: Detector = (doc, options): Finding[] => {
  const words = wordsOf(options.lexicon);
  const onePoint = new WeakMap<readonly Token[], ReadonlySet<number>>();
  const laterOf = (tokens: readonly Token[]): ReadonlySet<number> => {
    const known = onePoint.get(tokens);
    if (known !== undefined) return known;
    const found = laterOfOnePoint(
      tokens,
      tokens.flatMap((token, at) => (words.has(token.surface) ? [at] : [])),
    );
    onePoint.set(tokens, found);
    return found;
  };
  const isCounted: TokenTest = (token, at, tokens) => words.has(token.surface) && !laterOf(tokens).has(at);
  const fixedTerms = (doc.lexicons[FIXED_TERM_LEXICON] ?? []).map((entry) => entry.pattern);
  const cache: { defined?: readonly string[] } = {};
  // Read only when a sentence is over the limit: building the structure is the costly part.
  const defined = (): readonly string[] => (cache.defined ??= termsHolding(doc, words));
  return doc.sentences.flatMap((sentence) => {
    if (isFlattenedTable(sentence.text)) return [];
    const over = (terms: readonly string[]): readonly Token[] => {
      const counted = largestItem(sentence, countedTokens(sentence, isCounted, terms));
      return counted.length > options.limit ? counted : [];
    };
    const counted = over(fixedTerms).length === 0 ? [] : over([...fixedTerms, ...defined()]);
    return counted.length === 0 ? [] : [findingOf(sentence, counted, options.limit)];
  });
};

const NOMINAL: ReadonlySet<string> = new Set(["NOUN", "PROPN", "NUM"]);

const isNominal = (token: Token | undefined): boolean => token !== undefined && NOMINAL.has(token.pos);

const CLOSING_TO_OPENING: Readonly<Record<string, string>> = { "）": "（", ")": "(", "」": "「", "』": "『", "】": "【" };

const isSpace = (token: Token | undefined): boolean => token !== undefined && token.surface.trim() === "";

/** The index of the token an item ends with, before `at`: past spaces and a bracketed note (名前（必須）、). */
const itemEndBefore = (at: number, tokens: readonly Token[]): number => {
  const before = tokens.findLastIndex((token, index) => index < at && !isSpace(token));
  const opening = CLOSING_TO_OPENING[tokens[before]?.surface ?? ""];
  if (opening === undefined) return before;
  const opened = tokens.findLastIndex((token, index) => index < before && token.surface === opening);
  return opened === -1 ? before : itemEndBefore(opened, tokens);
};

/** The index of the token the next item starts with, past spaces. */
const itemStartAfter = (at: number, tokens: readonly Token[]): number => tokens.findIndex((token, index) => index > at && !isSpace(token));

/** A prefix bound to the noun after it (第I, 第 8 条, 各部署) starts a noun. */
const isBoundPrefix = (token: Token | undefined): boolean => token?.features?.["Bound"] === "Yes" && token.pos === "ADJ";

/** A dependent noun (こと, よう, ため) ends a clause, not a listed item, when a prefixed noun follows (取り組むよう、ご指示). */
const isDependentNoun = (token: Token | undefined): boolean => token?.features?.["NounType"] === "Dependent";

/** The words that tell a listed item from a clause: those that may lead an item's noun ("and", "the"), close a series, or open a clause. */
const ITEM_WORD_LEXICON = "list-item-word";

/** Where the next item's noun stands: past the words that lead it ("and the") and the adjectives after them ("and red apples"). */
const itemHeadAfter = (at: number, tokens: readonly Token[], leads: ReadonlySet<string>): number => {
  const start = itemStartAfter(at, tokens);
  const isLead = (token: Token): boolean => leads.has(token.surface.toLowerCase());
  if (tokens[start] === undefined || !isLead(tokens[start])) return start;
  return tokens.findIndex((token, index) => index > start && !isSpace(token) && !isLead(token) && token.pos !== "ADJ");
};

const startsNoun = (at: number, tokens: readonly Token[], itemEnd: Token | undefined, leads: ReadonlySet<string>): boolean => {
  const start = itemHeadAfter(at, tokens, leads);
  return isNominal(tokens[start]) || (isBoundPrefix(tokens[start]) && isNominal(tokens[itemStartAfter(start, tokens)]) && !isDependentNoun(itemEnd));
};

const QUOTE_CLOSERS: ReadonlySet<string> = new Set(["」", "』"]);
const QUOTE_OPENERS: ReadonlySet<string> = new Set(["「", "『"]);

/** Whether the token at `closer` closes a quotation of a noun phrase (「技術の確立」), not of a clause (「成功した」). */
const closesNounQuotation = (closer: number, tokens: readonly Token[]): boolean =>
  QUOTE_CLOSERS.has(tokens[closer]?.surface ?? "") && isNominal(tokens[closer - 1]);

/**
 * A comma from one quoted noun phrase straight to the next (「計画」、「予算」) lists quoted items. A noun before a quotation
 * (対応するもの、「A」に関しては) may end a clause, and so may a quoted clause, so only noun quotation to noun quotation counts.
 */
const betweenQuotations = (at: number, tokens: readonly Token[]): boolean => {
  const before = tokens.findLastIndex((token, index) => index < at && !isSpace(token));
  const start = itemStartAfter(at, tokens);
  if (!QUOTE_OPENERS.has(tokens[start]?.surface ?? "")) return false;
  const after = tokens.findIndex((token, index) => index > start && QUOTE_CLOSERS.has(token.surface));
  return closesNounQuotation(before, tokens) && closesNounQuotation(after, tokens);
};

/**
 * A comma between two nouns separates listed items (名前、会社名、連絡先), not clauses. A bracketed note after an item is part of
 * it, a noun after its prefix (第I、第II) is a noun, and so is a quotation listed next to another.
 */
export const separatesItems = (at: number, tokens: readonly Token[], leads: ReadonlySet<string> = new Set()): boolean => {
  const itemEnd = tokens[itemEndBefore(at, tokens)];
  return betweenQuotations(at, tokens) || (isNominal(itemEnd) && startsNoun(at, tokens, itemEnd, leads));
};

/**
 * A sentence cut by more than limit of the lexicon's commas (読点). Commas between listed nouns, and between the short bare words
 * of a list, are not counted. A table a converter flattened into one sentence is cells, not the writer's sentence.
 */
export const sentenceCommaCount: Detector = (doc, options): Finding[] => {
  const commas = wordsOf(options.lexicon);
  const isComma = (token: Token): boolean => commas.has(token.surface);
  const itemWords = doc.lexicons[ITEM_WORD_LEXICON] ?? [];
  const ofGroup = (group: string): ReadonlySet<string> => wordsOf(itemWords.filter((entry) => entry.group === group));
  const leads = new Set([...wordsOf(itemWords.filter((entry) => entry.group === undefined)), ...ofGroup("conjunction")]);
  const series = { joiners: ofGroup("conjunction"), clauseOpeners: ofGroup("clause"), leads };
  const asides = { colons: ofGroup("list-colon"), opens: ofGroup("aside-open"), closes: ofGroup("aside-close"), quotes: ofGroup("quote") };
  const detailOf = (group: string): ReadonlySet<string> => wordsOf((doc.lexicons["instrument-detail-word"] ?? []).filter((entry) => entry.group === group));
  const details = {
    dated: detailOf("dated"),
    dateFillers: detailOf("date-filler"),
    roleLeads: detailOf("role-lead"),
    amendments: detailOf("amendment"),
    months: wordsOf(doc.lexicons["month-name"]),
  };
  const listed = new WeakMap<readonly Token[], ReadonlySet<number>>();
  const listedIn = (tokens: readonly Token[]): ReadonlySet<number> => {
    const known =
      listed.get(tokens) ??
      new Set([
        ...bareListCommas(tokens, isComma),
        ...numberedListCommas(tokens, isComma),
        ...seriesCommas(tokens, isComma, series),
        ...bareVerbRowCommas(tokens, isComma, series.joiners),
        ...emptyItemCommas(tokens, isComma),
        ...asideCommas(tokens, isComma, asides),
        ...singleQuotedCommas(tokens, isComma),
        ...instrumentDetailCommas(tokens, isComma, details),
      ]);
    listed.set(tokens, known);
    return known;
  };
  const counts: TokenTest = (token, at, tokens) => isComma(token) && !separatesItems(at, tokens, leads) && !listedIn(tokens).has(at);
  const openings = itemWords.filter((entry) => entry.group === "item-opening").map((entry) => new RegExp(`^(?:${entry.pattern})`, "u"));
  const semicolons = ofGroup("item-semicolon");
  const brackets = doc.lexicons[ENUMERATED_ITEM_LEXICON] ?? [];
  const rowWord = (group: string): ReadonlySet<string> => wordsOf((doc.lexicons["run-on-series-word"] ?? []).filter((entry) => entry.group === group));
  const rowWords = { ...series, copulas: rowWord("copula"), infinitives: rowWord("infinitive"), exampleOpeners: rowWord("example") };
  const runOnIn = (tokens: readonly Token[]): ReadonlySet<Token | undefined> =>
    new Set([...runOnSeriesCommas(tokens, isComma, rowWords, asides)].map((at) => tokens[at]));
  const largestItemOf: PieceOf = (sentence, counted) => {
    const runOn = runOnIn(sentence.tokens ?? []);
    return largestListPart(sentence, counted, itemSemicolons(sentence, semicolons, openings), semicolons, brackets, (token) => runOn.has(token));
  };
  const eras = (doc.lexicons["calendar-era"] ?? []).map((entry) => entry.pattern);
  const kept = doc.sentences.filter((sentence) => !isFlattenedTable(sentence.text, eras));
  return sentencesOver({ ...doc, sentences: kept }, options.limit, counts, [], largestItemOf);
};

const CONJUNCTIVE = "SCONJ";

/** The phrases ending in a prefatory が (繰り返しになりますが、〜の件でありますが): no contrast with what follows. */
export const PREFATORY_LEXICON = "adversative-ga-prefatory";

/** The phrases opening with a causal が (惧れるが故に): the parser reads that が as conjunctive, but it gives a reason, not a contrast. */
export const CAUSAL_LEXICON = "adversative-ga-causal";

/**
 * A sentence joining more than limit clauses with the lexicon's conjunctive particle (逆接の「が」), not the same word as a
 * case particle, not inside a prefatory or a causal phrase, and contrasting two clauses (adversative-ga.ts).
 */
export const sentenceConjunctiveCount: Detector = (doc, options): Finding[] => {
  const words = wordsOf(options.lexicon);
  const notContrast = [...(doc.lexicons[PREFATORY_LEXICON] ?? []), ...(doc.lexicons[CAUSAL_LEXICON] ?? [])];
  const counts: TokenTest = (token, at, tokens) => token.pos === CONJUNCTIVE && words.has(token.surface) && isContrastiveGa(at, tokens);
  return sentencesOver(doc, options.limit, counts, notContrast);
};

type Opened = { readonly sentence: Sentence; readonly opener: string | undefined };

/**
 * The lexicon's word the sentence opens with, unless it opens with one of `notOpeners`: "This Agreement" and "This section"
 * point at the document itself, not back at the sentence before.
 */
const openerOf = (sentence: Sentence, lexicon: Lexicon, notOpeners: Lexicon): string | undefined =>
  notOpeners.some((entry) => entryOpens(sentence, entry)) ? undefined : lexicon.find((entry) => entryOpens(sentence, entry))?.pattern;

/** The phrases that open a sentence with a lexicon word but do not point back (this-document references). */
export const NOT_OPENER_LEXICON = "demonstrative-not-opener";

/** Runs of consecutive sentences in one paragraph that each open with a lexicon word. */
export const openerRuns = (sentences: readonly Sentence[], lexicon: Lexicon, notOpeners: Lexicon = []): Opened[][] =>
  sentences
    .map((sentence) => ({ sentence, opener: openerOf(sentence, lexicon, notOpeners) }))
    .reduce<Opened[][]>(
      (runs, opened) => {
        if (opened.opener === undefined) return [...runs, []];
        const last = runs.at(-1) ?? [];
        return [...runs.slice(0, -1), [...last, opened]];
      },
      [[]],
    )
    .filter((run) => run.length > 0);

/** The opening words that, repeated at the head of the next sentence, carry the same subject on (It … It …). */
export const CONTINUING_LEXICON = "demonstrative-continuing";

/**
 * How many sentences of the run send the reader back: a sentence opening with the same continuing word as the one before
 * keeps that sentence's subject, so a chain of them counts once.
 */
const runCount = (run: readonly Opened[], continuing: ReadonlySet<string>): number =>
  run.filter((opened, at) => !(opened.opener !== undefined && continuing.has(opened.opener) && run[at - 1]?.opener === opened.opener)).length;

/** Words are set apart by spaces, so sentences quoted together are too (…small purchases. This means …); characters are not. */
const joinerOf = (unit: LengthUnit): string => (unit === "char" ? "" : " ");

const runFinding = (run: readonly Opened[], count: number, options: DetectorOptions, unit: LengthUnit): Finding => {
  const first = run[0];
  return {
    rule: "",
    severity: "info",
    line: 0,
    column: 0,
    quote: run.map(({ sentence }) => sentence.text.trim()).join(joinerOf(unit)),
    values: { word: first?.opener ?? "", count, limit: options.limit, offset: first?.sentence.span.start ?? 0 },
  };
};

/** More than limit sentences in a row within one paragraph, each opening with a word from the lexicon (これ, その). */
export const openerRun: Detector = (doc, options): Finding[] => {
  const lexicon = options.lexicon ?? [];
  const notOpeners = doc.lexicons[NOT_OPENER_LEXICON] ?? [];
  const continuing = new Set((doc.lexicons[CONTINUING_LEXICON] ?? []).map((entry) => entry.pattern));
  return doc.paragraphs.flatMap((paragraph) =>
    openerRuns(paragraph.sentences, lexicon, notOpeners)
      .map((run) => ({ run, count: runCount(run, continuing) }))
      .filter(({ count }) => count > options.limit)
      .map(({ run, count }) => runFinding(run, count, options, doc.lengthUnit)),
  );
};
