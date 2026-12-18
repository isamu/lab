/** 本文の一続き（文）。start は文書の中の位置。 */
export type BodyText = { readonly start: number; readonly text: string };

/** offset を含む文。texts は start の昇順で、二分探索で引く。 */
export const sentenceAt = (texts: readonly BodyText[], offset: number): BodyText | undefined => {
  let low = 0;
  let high = texts.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const body = texts[middle];
    if (body === undefined) return undefined;
    if (offset < body.start) high = middle - 1;
    else if (offset >= body.start + body.text.length) low = middle + 1;
    else return body;
  }
  return undefined;
};
