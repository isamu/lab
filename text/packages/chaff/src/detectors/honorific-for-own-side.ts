import type { Detector, Finding, Lexicon, Sentence, Token } from "../plugin.ts";
import { quotedIn, isWithinAny } from "../quoted-span.ts";
import { entryRanges, type TokenRange } from "./lexicon-match.ts";

/** The words a document names its own side by (私, 弊社): person-consistency's list, read here as well. */
const OWN_SIDE_LEXICON = "person-form";
/** The people of one's own side named after 弊社の / 私の (担当者, 母). */
const MEMBER_LEXICON = "own-side-member";

const SUBJECT_PARTICLES: ReadonlySet<string> = new Set(["が", "は", "も"]);
const NOMINAL: ReadonlySet<string> = new Set(["NOUN", "PROPN", "PRON"]);
/** A noun run after の longer than this is a description, not a person (弊社の新しい製品の担当). */
const MEMBER_MAX_TOKENS = 3;
/** After て, these hand the act to someone else (ご覧になっていただく): the honorific is theirs. */
const ACT_OF_OTHERS: ReadonlySet<string> = new Set(["いただく", "頂く", "くださる", "下さる", "もらう", "貰う"]);

/** いらっしゃいませ, お越しくださいませ: said to the reader, never of oneself. */
const REQUEST_ENDING = "ませ";
/** The imperative (なさい, 召し上がれ) ends in one of these, with no polite ending (ます) after it: said to another. */
const IMPERATIVE_END = /[いれ]$/u;
const POLITE_HEAD = "ま";

type OwnSubject = { readonly name: string; readonly particle: number };
type Honorific = TokenRange & { readonly pattern: string };

const written = (tokens: readonly Token[], start: number, end: number): string =>
  tokens
    .slice(start, end)
    .map((token) => token.surface)
    .join("");

const isAdposition = (token: Token | undefined, surfaces: ReadonlySet<string>): boolean => token?.pos === "ADP" && surfaces.has(token.surface);

/** Whether the noun run between 弊社の and the particle names a person of one's own side: a name, or a listed member. */
const namesMember = (run: readonly Token[], members: Lexicon): boolean => {
  const name = written(run, 0, run.length);
  return run.some((token) => token.pos === "PROPN") || members.some((member) => name.endsWith(member.pattern));
};

/** The subject 弊社の担当者が, from the token after の: the particle's index, or undefined. */
const memberParticle = (tokens: readonly Token[], afterNo: number, members: Lexicon): number | undefined => {
  const runEnd = tokens.findIndex((token, at) => at >= afterNo && !NOMINAL.has(token.pos));
  const run = tokens.slice(afterNo, runEnd === -1 ? tokens.length : runEnd);
  if (run.length === 0 || run.length > MEMBER_MAX_TOKENS || !namesMember(run, members)) return undefined;
  return isAdposition(tokens[afterNo + run.length], SUBJECT_PARTICLES) ? afterNo + run.length : undefined;
};

/** 私が, or 弊社の担当者が, starting at a listed own-side word. A word joined to a noun before it (東京本社) is part of that noun. */
const ownSubjectAt = (tokens: readonly Token[], head: TokenRange, members: Lexicon): OwnSubject | undefined => {
  if (NOMINAL.has(tokens[head.start - 1]?.pos ?? "")) return undefined;
  const next = tokens[head.end];
  if (isAdposition(next, SUBJECT_PARTICLES)) return { name: written(tokens, head.start, head.end), particle: head.end };
  if (!isAdposition(next, new Set(["の"]))) return undefined;
  const particle = memberParticle(tokens, head.end + 1, members);
  return particle === undefined ? undefined : { name: written(tokens, head.start, particle), particle };
};

const ownSubjects = (sentence: Sentence, ownSide: Lexicon, members: Lexicon): OwnSubject[] => {
  const tokens = sentence.tokens ?? [];
  return ownSide.flatMap((entry) => entryRanges(sentence, entry).flatMap((head) => ownSubjectAt(tokens, head, members) ?? []));
};

/** A verb, or another subject (お客様が), between the own subject and the honorific: the honorific is not the subject's act. */
const blocked = (tokens: readonly Token[], from: number, to: number): boolean =>
  tokens.slice(from, to).some((token, offset) => token.pos === "VERB" || (NOMINAL.has(token.pos) && isAdposition(tokens[from + offset + 1], new Set(["が"]))));

/** なさい, おっしゃい, 召し上がれ: an order to another, not one's own act. いらっしゃいます is not one. */
const imperative = (tokens: readonly Token[], end: number): boolean =>
  IMPERATIVE_END.test(tokens[end - 1]?.surface ?? "") && !(tokens[end]?.surface.startsWith(POLITE_HEAD) ?? false);

/** After て, the act handed to another (ご覧になっていただく). */
const handedOn = (tokens: readonly Token[], next: Token): boolean => {
  const after = tokens[tokens.indexOf(next) + 1];
  return next.surface === "て" && after !== undefined && ACT_OF_OTHERS.has(after.lemma ?? after.surface);
};

/** The honorific modifies the noun after it (ご覧になった方, ご存じのとおり), greets or asks (いらっしゃいませ), or hands the act on. */
const actOfAnother = (tokens: readonly Token[], end: number): boolean => {
  if (tokens[end]?.surface === REQUEST_ENDING || imperative(tokens, end)) return true;
  const next = tokens.slice(end).find((token) => token.pos !== "AUX");
  if (next === undefined) return false;
  return NOMINAL.has(next.pos) || isAdposition(next, new Set(["の"])) || handedOn(tokens, next);
};

const honorificsIn = (sentence: Sentence, forms: Lexicon): Honorific[] => {
  const tokens = sentence.tokens ?? [];
  const quoted = quotedIn(sentence);
  return forms
    .flatMap((entry) => entryRanges(sentence, entry).map((range) => ({ ...range, pattern: entry.pattern })))
    .filter((range) => {
      const [first, last] = [tokens[range.start], tokens[range.end - 1]];
      return first !== undefined && last !== undefined && !isWithinAny(quoted, { start: first.span.start, end: last.span.end });
    });
};

/** The first honorific the sentence uses for its own-side subject's act. */
const misdirected = (sentence: Sentence, forms: Lexicon, ownSide: Lexicon, members: Lexicon): { matched: string; subject: string } | undefined => {
  const tokens = sentence.tokens ?? [];
  const honorifics = honorificsIn(sentence, forms);
  const pairs = ownSubjects(sentence, ownSide, members).flatMap((subject) => {
    const honorific = honorifics.find((range) => range.start > subject.particle && !blocked(tokens, subject.particle + 1, range.start));
    return honorific === undefined || actOfAnother(tokens, honorific.end) ? [] : [{ matched: honorific.pattern, subject: subject.name }];
  });
  return pairs[0];
};

/** 尊敬語 used for the act of the writer's own side (私がご覧になる, 弊社の担当者がお越しになる). Needs part-of-speech tags. */
export const honorificForOwnSide: Detector = (doc, options): Finding[] => {
  const ownSide = doc.lexicons[OWN_SIDE_LEXICON] ?? [];
  const members = doc.lexicons[MEMBER_LEXICON] ?? [];
  const hits = doc.sentences.flatMap((sentence) => {
    const found = sentence.tokens === undefined ? undefined : misdirected(sentence, options.lexicon ?? [], ownSide, members);
    return found === undefined ? [] : [{ sentence, ...found }];
  });
  if (hits.length < options.limit) return [];
  return hits.map((hit) => ({
    rule: "",
    severity: "warning",
    line: 0,
    column: 0,
    quote: hit.sentence.text.trim(),
    values: { matched: hit.matched, subject: hit.subject, count: hits.length, limit: options.limit, offset: hit.sentence.span.start },
  }));
};
