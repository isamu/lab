// The brackets of an access date after a cited source ((参照 2024-03-12), （2024/3/12閲覧）). Pure.

/** A short aside on one line, either width. */
const SHORT_ASIDE = /[（(]([^（）()\n]{1,40})[）)]/gu;

/** A date with its year (2024-03-12, 2024/3/12, 2024年3月12日), not a section's number in a cross-reference ((1-1リンク参照)). */
const DATE = /\d{4}\s*[-/.年]\s*\d{1,2}/u;

const isAccessDate = (inside: string, labels: readonly string[]): boolean => {
  const trimmed = inside.trim().toLowerCase();
  return DATE.test(trimmed) && labels.some((label) => trimmed.startsWith(label) || trimmed.endsWith(label));
};

/**
 * The offsets in `source` of both brackets of every access date: an aside that holds a date and starts or ends with a
 * label from the lexicon access-date-label (参照, 閲覧, accessed). The citation style sets its brackets, not the prose.
 */
export const accessDateBracketOffsets = (source: string, labels: readonly string[]): ReadonlySet<number> => {
  const lowered = labels.map((label) => label.toLowerCase());
  return new Set(
    [...source.matchAll(SHORT_ASIDE)]
      .filter((match) => isAccessDate(match[1] ?? "", lowered))
      .flatMap((match) => [match.index, match.index + match[0].length - 1]),
  );
};
