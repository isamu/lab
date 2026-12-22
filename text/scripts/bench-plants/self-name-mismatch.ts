// Seeded slips for `yarn bench`: a rule document that calls itself by another word than its title's. Pure and deterministic.
import { isProse, rewriteFirst, type Mutation, type Plant } from "../bench-text.ts";

const TITLE_WORD = "この規程";
const OTHER_WORD = "この規則";

/** 題名が「〜規程」の文書の「この規程」を一つ「この規則」にする。 */
const selfNameMismatch = (source: string): Plant | undefined =>
  rewriteFirst(
    source,
    (line) => isProse(line) && line.startsWith(TITLE_WORD),
    (line) => line.replace(TITLE_WORD, OTHER_WORD),
  );

export const MUTATIONS: readonly Mutation[] = [{ id: "self-name-mismatch", rule: "self-name-mismatch", languages: ["ja"], plant: selfNameMismatch }];
