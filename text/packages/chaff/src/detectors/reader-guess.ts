import type { Lexicon, LexiconEntry, Sentence } from "../plugin.ts";
import { comparableText, entryEnds, entryIn, entryOpens } from "./lexicon-match.ts";

// An opening that guesses what the reader has met: a condition, a comma, and what chaff's word list calls the turn
// (If you have ever X, you have probably Y / X を使っていると、Y に迷うことがあります). The word list's groups:
//   guess-open   the condition, where the sentence starts with it (If you)
//   guess-if     the condition, anywhere in the sentence, its comma included (ていると、)
//   guess-turn   what the reader is taken to have met, after the comma (you have probably, ことがあります)

const COMMAS = new Set([",", "、", "，"]);

/** Where the condition's comma ends, at or after the condition's last character. Positions are those of entryEnds. */
const commaAfter = (sentence: Sentence, conditionEnd: number): number | undefined => {
  if (sentence.tokens !== undefined) return sentence.tokens.find((token) => COMMAS.has(token.surface) && token.span.end >= conditionEnd)?.span.end;
  const at = [...comparableText(sentence)].findIndex((char, index) => COMMAS.has(char) && index + 1 >= conditionEnd);
  return at === -1 ? undefined : at + 1;
};

const firstEnd = (sentence: Sentence, entry: LexiconEntry): number[] => entryEnds(sentence, entry).slice(0, 1);

const conditionEnds = (sentence: Sentence, lexicon: Lexicon): number[] =>
  lexicon
    .filter((entry) => (entry.group === "guess-open" && entryOpens(sentence, entry)) || (entry.group === "guess-if" && entryIn(sentence, entry)))
    .flatMap((entry) => firstEnd(sentence, entry));

/** The turn that guesses the reader's experience after the condition, or undefined. */
export const readerGuess = (sentence: Sentence, lexicon: Lexicon): LexiconEntry | undefined => {
  const commas = conditionEnds(sentence, lexicon).flatMap((end) => commaAfter(sentence, end) ?? []);
  if (commas.length === 0) return undefined;
  const condition = Math.min(...commas);
  return lexicon.find((entry) => entry.group === "guess-turn" && entryEnds(sentence, entry).some((end) => end > condition));
};
