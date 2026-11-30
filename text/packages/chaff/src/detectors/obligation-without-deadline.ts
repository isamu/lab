// A duty that happens at a point in time (pay, deliver, return, notify; 支払う, 提出する, 通知する) written with no time at
// all, in a contract that gives most of its other duties a limit: by when must it be done? The drafter decides whether
// duties carry limits, so only the minority in one document is pointed at, as vague-deadline does. A sentence holding
// a vague limit (promptly) is vague-deadline's; one stating an amount (pays a fee of $9,000) sets a price, and its
// timing is another clause's. The words come from the language package's word lists: timed-duty (the act),
// duty-marker (shall, will), duty-ending (う, するものとする: what may follow a Japanese act at the sentence end),
// stated-deadline (by the, までに) with concrete-deadline and vague-deadline, deadline-permission, currency-notation, paragraph-pointer (前項)
// and accrued-charge (遅延損害金: paid with the late payment it accrues on). Pure.
import { quoteAt } from "./structure-tree.ts";
import { actsTimedAt, type NamedDeadline, type Units } from "./deadline-unit.ts";
import { pointedParagraphs } from "./paragraph-pointer.ts";
import { inDocumentOrder } from "../structure/issues.ts";
import { escapeRegExp } from "../orthography.ts";
import { grantsRight, statesConcrete, vagueIn } from "./vague-deadline.ts";
import type { Detector, Finding, LexiconEntry, ProseDocument, Span, StructureNode } from "../plugin.ts";

export type UntimedDuty = { readonly offset: number; readonly act: string };

/**
 * sameLine: the sentence goes on the line of the one before it (no line break between them). timedActs: the acts whose
 * dated deadline (支払期日 for 支払) its article, else its list or paragraph, names; a duty to do one of them is timed. place: its
 * article (where it starts) and its paragraph's number in it.
 */
type Text = {
  readonly start: number;
  readonly text: string;
  readonly sameLine?: boolean;
  readonly timedActs?: readonly string[];
  readonly place?: Place | undefined;
};

type Place = { readonly article: number; readonly paragraph: number };

/** What the word lists give the decision. */
export type DutyWords = {
  readonly acts: readonly string[];
  readonly markers: readonly string[];
  /** Words that, between the marker and the act, make the duty one not to act (will not submit). */
  readonly negations: readonly string[];
  readonly endings: readonly string[];
  /** Phrases or frames that give a sentence a limit: concrete-deadline and stated-deadline. */
  readonly limits: readonly string[];
  /** Words that, where they stand, are no limit though a limit's words are in them (解除の日までの委託料: までの). */
  readonly notLimits: readonly string[];
  readonly vague: readonly string[];
  /** Words that send the reader to other terms for how the act is done (according to the terms in the Order Form). */
  readonly deferrals: readonly string[];
  readonly permissions: readonly LexiconEntry[];
  readonly currencies: readonly LexiconEntry[];
  /** Words that point at another paragraph of the article (前項, 本条1項). */
  readonly paragraphPointers?: readonly LexiconEntry[];
  /** Charges that accrue on another payment while it is late (遅延損害金, late payment interest): that payment times them. */
  readonly accruals?: readonly string[];
};

const LATIN = /\p{Script=Latin}/u;
const LETTER = /\p{L}/u;
const DIGIT = /\p{Nd}/u;
const SENTENCE_MARKS = new Set(["。", "．", ".", "!", "?", "！", "？", ";", ":"]);
/** How many words an aside between the duty marker and the act may hold: "shall, at its option, return". */
const MARKER_REACH_WORDS = 4;
/** How far before an amount's trailing mark its number may end (88万円, 1,000 円). */
const AMOUNT_REACH = 3;

const withoutEnding = (text: string): string => {
  const chars = [...text.trimEnd()];
  const last = chars.findLastIndex((char) => !SENTENCE_MARKS.has(char) && char.trim() !== "");
  return chars.slice(0, last + 1).join("");
};

const latinWords = (lower: string): { readonly word: string; readonly at: number }[] =>
  [...lower.matchAll(/[\p{L}']+/gu)].map((match) => ({ word: match[0], at: match.index }));

/** The act a Latin-script duty binds: an act word within reach after a duty marker (shall return, will notify). */
const latinActAt = (lower: string, words: DutyWords): { readonly act: string; readonly at: number } | undefined => {
  const tokens = latinWords(lower);
  const markerWords = words.markers.map((marker) => marker.toLowerCase().split(/\s+/u));
  const markerEnds = tokens.flatMap((_, index) =>
    markerWords.filter((parts) => parts.every((part, offset) => tokens[index + offset]?.word === part)).map((parts) => index + parts.length),
  );
  const acts = new Set(words.acts.map((act) => act.toLowerCase()));
  const negations = new Set(words.negations.map((word) => word.toLowerCase()));
  return markerEnds
    .flatMap((end) => {
      const reach = tokens.slice(end, end + MARKER_REACH_WORDS);
      const act = reach.findIndex((token) => acts.has(token.word));
      const found = reach[act];
      const marker = tokens[end - 1];
      if (found === undefined || marker === undefined || reach.slice(0, act).some((token) => negations.has(token.word))) return [];
      // The act is the verb right after the marker, or after an aside set off by a comma ("shall, at its option, return");
      // a later act word is an object ("shall send each invoice").
      const aside = lower
        .slice(marker.at + marker.word.length, found.at)
        .trimStart()
        .startsWith(",");
      return act === 0 || aside ? [found] : [];
    })
    .map((token) => ({ act: token.word, at: token.at }))[0];
};

/** The act a duty written as the sentence's last predicate binds (支払う, 通知するものとする, 通知します). */
const endingActAt = (text: string, words: DutyWords): { readonly act: string; readonly at: number } | undefined => {
  const ending = withoutEnding(text);
  const act = words.acts.find((stem) => stem !== "" && words.endings.some((tail) => ending.endsWith(`${stem}${tail}`)));
  if (act === undefined) return undefined;
  return { act, at: ending.lastIndexOf(act) };
};

const actIn = (text: string, words: DutyWords): { readonly act: string; readonly at: number } | undefined =>
  words.acts.some((act) => LATIN.test(act)) ? latinActAt(text.toLowerCase(), words) : endingActAt(text, words);

/** An amount (¥1,000, 1,000円, $9,000) in the sentence: it sets what is paid, and when is another clause's. */
export const statesAmount = (text: string, currencies: readonly LexiconEntry[]): boolean =>
  currencies
    .filter((entry) => entry.pattern !== "")
    .some((entry) => {
      const parts = text.split(entry.pattern);
      return parts.slice(1).some((after, index) => {
        const before = parts[index] ?? "";
        return entry.position === "before" ? DIGIT.test(after.trimStart().charAt(0)) : DIGIT.test(before.trimEnd().slice(-AMOUNT_REACH));
      });
    });

const isWordStart = (text: string, at: number): boolean => !LETTER.test(text.charAt(at - 1));

/** The sentence with the words that are no limit blanked out, so that a limit's words inside them are not read. */
const withoutNotLimits = (text: Text, notLimits: readonly string[]): Text => ({
  start: text.start,
  text: notLimits.filter((word) => word !== "").reduce((masked, word) => masked.replaceAll(word, " ".repeat(word.length)), text.text),
});

const FRAME = "…";

/** A phrase in the sentence; a Latin one only as whole words (by the, not by their). */
const phraseIn = (text: string, phrase: string): boolean => {
  const lower = text.toLowerCase();
  const wanted = phrase.toLowerCase().trim();
  if (wanted === "") return false;
  if (!LATIN.test(wanted)) return lower.includes(wanted);
  return [...lower.matchAll(new RegExp(escapeRegExp(wanted), "gu"))].some(
    (match) => !LETTER.test(lower.charAt(match.index - 1)) && !LETTER.test(lower.charAt(match.index + wanted.length)),
  );
};

/** A limit in the sentence: a frame (within … days) or a phrase (by the, までに), outside the words that are no limit. */
const statesLimit = (text: Text, words: DutyWords): boolean => {
  const masked = withoutNotLimits(text, words.notLimits);
  const frames = words.limits.filter((limit) => limit.includes(FRAME));
  return statesConcrete(masked, frames) || words.limits.some((limit) => !limit.includes(FRAME) && phraseIn(masked.text, limit));
};

const limited = (text: Text, words: DutyWords): boolean => statesLimit(text, words) || vagueIn(text, words.vague).length > 0;

/** For each sentence, the index after the last sentence on its line: the time of a duty often follows it (Fees are due within 30 days). */
const lineEnds = (texts: readonly Text[]): number[] => {
  const ends: number[] = [];
  texts.reduceRight((after, _text, index) => {
    const end = texts[index + 1]?.sameLine === true ? after : index + 1;
    ends[index] = end;
    return end;
  }, texts.length);
  return ends;
};

type Bound = { readonly place: Place; readonly act: string; readonly text: string };

/** The limited sentences of articles, with the act each binds. */
const limitedBounds = (texts: readonly Text[], words: DutyWords): Bound[] =>
  texts.flatMap((text) => {
    const act = text.place === undefined || !limited(text, words) ? undefined : actIn(text.text, words);
    return act === undefined || text.place === undefined ? [] : [{ place: text.place, act: act.act.toLowerCase(), text: text.text }];
  });

/**
 * Whether another paragraph of the duty's article times the same act and one of the two points at the other: an article
 * that says what is paid in its first paragraph and, in its third, pays 「本条1項に定める対価」 within ten days, or pays
 * 「前項の対価」 by bank transfer after the paragraph that gives the time.
 */
const timedInArticle = (text: Text, act: string, bounds: readonly Bound[], pointers: readonly LexiconEntry[]): boolean => {
  const place = text.place;
  if (place === undefined || pointers.length === 0) return false;
  const pointed = pointedParagraphs(text.text, place.paragraph, pointers);
  return bounds.some(
    (bound) =>
      bound.place.article === place.article &&
      bound.place.paragraph !== place.paragraph &&
      bound.act === act.toLowerCase() &&
      (pointed.includes(bound.place.paragraph) || pointedParagraphs(bound.text, bound.place.paragraph, pointers).includes(place.paragraph)),
  );
};

/**
 * Each duty to act at a point in time whose sentence, and the rest of whose line, states no limit, holds no vague one, grants no right and states
 * no amount, and whose article times its act in a paragraph one of the two points at, when more sentences of the document state a limit than hold such a duty: these duties are then the
 * document's minority.
 */
export const untimedDuties = (texts: readonly Text[], words: DutyWords): UntimedDuty[] => {
  const ends = lineEnds(texts);
  const bounds = limitedBounds(texts, words);
  const found = texts.flatMap((text, index) => {
    const line = texts.slice(index, ends[index]);
    if (line.some((later) => limited(later, words) || words.deferrals.some((deferral) => phraseIn(later.text, deferral)))) return [];
    if (grantsRight(text, words.permissions) || statesAmount(text.text, words.currencies)) return [];
    if ((words.accruals ?? []).some((accrual) => phraseIn(text.text, accrual))) return [];
    const act = actIn(text.text, words);
    if (act === undefined || (LATIN.test(act.act) && !isWordStart(text.text, act.at))) return [];
    if (text.timedActs?.some((timed) => timed.toLowerCase() === act.act.toLowerCase()) === true) return [];
    if (timedInArticle(text, act.act, bounds, words.paragraphPointers ?? [])) return [];
    return [{ offset: text.start + act.at, act: text.text.slice(act.at, act.at + act.act.length) }];
  });
  const limitedSentences = texts.filter((text) => statesLimit(text, words)).length;
  return limitedSentences > found.length ? found : [];
};

const patternsOf = (doc: ProseDocument, lexicon: string): string[] => (doc.lexicons[lexicon] ?? []).map((entry) => entry.pattern);

const unitsOf = (doc: ProseDocument): Units => ({
  articles: doc.structure === undefined ? [] : inDocumentOrder(doc.structure).flatMap((node) => (node.kind === "article" ? [node.span] : [])),
  lists: doc.lists.map((list) => list.span),
  paragraphs: doc.paragraphs.map((paragraph) => paragraph.span),
});

/** The acts a sentence's unit names a dated deadline for (named-deadline: the name, and the act as its group). */
const timedActsReader = (doc: ProseDocument): ((offset: number) => string[]) => {
  const deadlines: NamedDeadline[] = (doc.lexicons["named-deadline"] ?? []).flatMap((entry) =>
    entry.group === undefined ? [] : [{ name: entry.pattern, act: entry.group }],
  );
  if (deadlines.length === 0) return () => [];
  const units = unitsOf(doc);
  return (offset) => actsTimedAt(doc.source, units, offset, deadlines, phraseIn);
};

const within = (span: Span, offset: number): boolean => offset >= span.start && offset < span.end;

/** The paragraph's number: its item's label among the article's own items (2, ２), or 1 for the article's first, unnumbered text. */
const paragraphOf = (article: StructureNode, offset: number): number | undefined => {
  const item = article.children.find((child) => child.kind === "item" && within(child.span, offset));
  if (item === undefined) return 1;
  const label = Number(String(item.attrs["label"] ?? "").normalize("NFKC"));
  return Number.isInteger(label) && label > 0 ? label : undefined;
};

/** Where a sentence stands: its innermost article and the paragraph in it. */
const placeReader = (doc: ProseDocument): ((offset: number) => Place | undefined) => {
  const articles = doc.structure === undefined ? [] : inDocumentOrder(doc.structure).filter((node) => node.kind === "article");
  return (offset) => {
    const article = articles.filter((node) => within(node.span, offset)).at(-1);
    const paragraph = article === undefined ? undefined : paragraphOf(article, offset);
    return article === undefined || paragraph === undefined ? undefined : { article: article.span.start, paragraph };
  };
};

export const obligationWithoutDeadline: Detector = (doc): Finding[] => {
  const timedActs = timedActsReader(doc);
  const placeAt = placeReader(doc);
  return untimedDuties(
    doc.sentences.map((sentence, index) => ({
      start: sentence.span.start,
      text: sentence.text,
      sameLine: index > 0 && !doc.source.slice(doc.sentences[index - 1]?.span.end ?? 0, sentence.span.start).includes("\n"),
      timedActs: timedActs(sentence.span.start),
      place: placeAt(sentence.span.start),
    })),
    {
      acts: patternsOf(doc, "timed-duty"),
      markers: patternsOf(doc, "duty-marker"),
      negations: patternsOf(doc, "duty-negation"),
      endings: patternsOf(doc, "duty-ending"),
      limits: [...patternsOf(doc, "concrete-deadline"), ...patternsOf(doc, "stated-deadline")],
      notLimits: patternsOf(doc, "stated-deadline-not"),
      vague: patternsOf(doc, "vague-deadline"),
      deferrals: patternsOf(doc, "duty-terms-elsewhere"),
      permissions: doc.lexicons["deadline-permission"] ?? [],
      currencies: doc.lexicons["currency-notation"] ?? [],
      paragraphPointers: doc.lexicons["paragraph-pointer"] ?? [],
      accruals: patternsOf(doc, "accrued-charge"),
    },
  ).map((duty) => ({
    rule: "obligation-without-deadline",
    severity: "info",
    line: 0,
    column: 0,
    quote: quoteAt(doc.source, duty.offset),
    values: { word: duty.act, offset: duty.offset },
  }));
};
