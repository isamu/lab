// lang-en/src/unclosed-bracket.ts の写し。アダプタは互いに依存しないので、和文の文書の中の英文の段落に同じ手当てをするために置く。元とのずれは test_mixed_language_stops.ts で比べる。
/**
 * sentence-splitter does not end a sentence while a bracket it has opened stays open. An opening bracket the writer
 * never closes ("the payment method (card to cash. If you were paid twice, …") so joins every sentence after it, up to
 * the end of the paragraph, into one.
 *
 * The splitter keeps one bracket of each kind open and the first closing one of that kind closes it, so a bracket is
 * left open at the end exactly when an opening one comes after the last closing one of its kind. Those opening
 * brackets are replaced by a plain character of the same length: a bracket pair that closes stays as it was.
 */
const KINDS: readonly (readonly [string, string])[] = [
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
];
// Neither a bracket, a stop nor a space, so the splitter reads it as part of the word it touches, as it read the bracket.
const PLAIN_MARK = "-";

const unmarkKind = (text: string, [open, close]: readonly [string, string]): string => {
  const lastClose = text.lastIndexOf(close);
  if (text.indexOf(open, lastClose + 1) < 0) return text;
  return text.slice(0, lastClose + 1) + text.slice(lastClose + 1).replaceAll(open, PLAIN_MARK);
};

/** The text with every opening bracket the splitter would leave open to the end replaced. The length does not change. */
export const unmarkUnclosedBrackets = (text: string): string => KINDS.reduce(unmarkKind, text);
