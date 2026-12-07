// Splitting a slow test's jobs into pieces that separate test files run, so CI's test parts can put them on different runners.

/**
 * The items split into `pieces` lists: heaviest first, each into the lightest list so far (the lowest-numbered on a tie).
 * Every item lands in exactly one list, and each list keeps the items' order.
 */
export const weightedPieces = <T>(items: readonly T[], weight: (item: T) => number, pieces: number): T[][] => {
  if (!Number.isInteger(pieces) || pieces < 1) throw new Error(`pieces: cannot split into ${pieces} pieces (a whole number from 1)`);
  const weights = items.map(weight);
  const heaviestFirst = weights.map((_, index) => index).toSorted((left, right) => (weights[right] ?? 0) - (weights[left] ?? 0) || left - right);
  const loads = Array.from({ length: pieces }, () => 0);
  const members = Array.from({ length: pieces }, (): Set<number> => new Set());
  heaviestFirst.forEach((index) => {
    const lightest = loads.indexOf(Math.min(...loads));
    loads[lightest] = (loads[lightest] ?? 0) + (weights[index] ?? 0);
    members[lightest]?.add(index);
  });
  return members.map((piece) => items.filter((_, index) => piece.has(index)));
};

/** The numbers n of the files named `<stem>_<n>.ts` among `names`, smallest first. */
export const pieceNumbers = (names: readonly string[], stem: string): number[] => {
  const pattern = new RegExp(`^${stem}_(\\d+)\\.ts$`, "u");
  return names.flatMap((name) => pattern.exec(name)?.slice(1, 2).map(Number) ?? []).toSorted((left, right) => left - right);
};
