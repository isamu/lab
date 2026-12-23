// Letters in square brackets inside round ones ((the forecast from Quay State [QSU])): a writer already inside a round bracket
// nests the next one as square, so the square bracket expands the letters as a round one does. Pure.

/** Quotes and spaces allowed between a bracket and the letters ([ “QSU” ]). */
const WRAP = String.raw`[\s"“”'‘’「」『』]*`;
const SQUARE_OPENED = new RegExp(String.raw`\[${WRAP}$`, "u");
/** The square bracket closes, and the round one right after it. */
const SQUARE_CLOSES_ROUND = new RegExp(String.raw`^${WRAP}\]${WRAP}[)）]`, "u");
/** How far before the letters, on their line, the round bracket may open. */
const ROUND_REACH = 200;
/** How far around the letters the brackets are read. */
const NEAR = 6;

/** Whether a round bracket opens before `at` on its line and does not close before it. */
const isInsideRound = (body: string, at: number): boolean => {
  const line =
    body
      .slice(Math.max(0, at - ROUND_REACH), at)
      .split("\n")
      .at(-1) ?? "";
  return (line.match(/[(（]/gu) ?? []).length > (line.match(/[)）]/gu) ?? []).length;
};

/** Whether the letters at `at` stand in square brackets that close a round bracket around them. */
export const isNestedSquareAt = (body: string, acronym: string, at: number): boolean =>
  SQUARE_OPENED.test(body.slice(Math.max(0, at - NEAR), at)) &&
  SQUARE_CLOSES_ROUND.test(body.slice(at + acronym.length, at + acronym.length + NEAR)) &&
  isInsideRound(body, at);
