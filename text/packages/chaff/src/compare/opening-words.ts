import type { ProseDocument, Sentence, Token } from "../plugin.ts";

const PROPER_NOUN = "PROPN";
const PUNCTUATION = "PUNCT";
const LABEL_END = /[:：]$/u;

/**
 * What may stand right after a person's or a company's name: "Grace said", "Grace will", "Grace's plan", "Grace, our
 * CTO", "Grace and Tom", "Grace from finance". Before anything else (Ongoing subscription, Rinse your) the word is not
 * a name.
 */
const AFTER_A_NAME: ReadonlySet<string> = new Set(["VERB", "AUX", "PART", PUNCTUATION, "CCONJ", "ADP"]);

/** Forms no one is named by, wherever they stand: a contraction (You're) and a label's own word (Pros). */
const NEVER_A_NAME: ReadonlySet<string> = new Set(["Contraction", "Label"]);

const isNeverAName = (token: Token): boolean => NEVER_A_NAME.has(token.features?.["OrdinaryForm"] ?? "");

/** A weekday or a month (Saturday mornings) is a fact although dictionaries list it as a word. */
const isOrdinary = ({ features }: Token): boolean =>
  features?.["CalendarName"] !== "Yes" && (features?.["OrdinaryWord"] === "Yes" || features?.["OrdinaryForm"] !== undefined);

/** A word of two small letters or more. A number, a capital or a lone letter goes on with a name: Sputnik 1, Karen A., Doe v. */
const SMALL_WORD = /^\p{Ll}[\p{L}\p{M}'’-]+$/u;

const goesOnWithWord = (next: Token | undefined): boolean => next !== undefined && SMALL_WORD.test(next.surface) && !AFTER_A_NAME.has(next.pos);

/** Whether the word at stands where any word takes a capital: first in its sentence, or first after a label ("Cons: Ongoing costs"). */
const opens = (tokens: readonly Token[], at: number): boolean => {
  const before = tokens.slice(0, at);
  return before.every((token) => token.pos === PUNCTUATION) || LABEL_END.test(before.at(-1)?.surface ?? "");
};

const readsAsWord = (tokens: readonly Token[], at: number): boolean => {
  const token = tokens[at];
  if (token?.pos !== PROPER_NOUN || !isOrdinary(token)) return false;
  if (isNeverAName(token)) return true;
  return goesOnWithWord(tokens[at + 1]) && opens(tokens, at);
};

const tokensOf = (sentence: Sentence): readonly Token[] => sentence.tokens ?? [];

/**
 * Where an ordinary word was read as a name only because a sentence or a label's text opens with a capital (Rinse your
 * bike, Cons: Ongoing costs), and where a contraction (You're) or a label (Pros) was. A word the document also
 * capitalises where nothing asks for it, or that stands as a name does ("Grace said", "Owner: Grace"), stays a name: a
 * dropped name must not go unreported.
 */
export const openingWordStarts = (doc: ProseDocument): ReadonlySet<number> => {
  const names = doc.sentences.flatMap((sentence) => {
    const tokens = tokensOf(sentence);
    return tokens.flatMap((token, at) => (token.pos === PROPER_NOUN ? [{ token, isWord: readsAsWord(tokens, at) }] : []));
  });
  const named = new Set(names.filter((name) => !name.isWord).map((name) => name.token.surface));
  return new Set(names.filter((name) => name.isWord && !named.has(name.token.surface)).map((name) => name.token.span.start));
};
