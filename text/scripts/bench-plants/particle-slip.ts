// Seeded particle slips for `yarn bench`: a noun of action between を and ができる, with no verb to take the object. Pure and deterministic.
import { isProse, rewriteFirst, type Mutation, type Plant } from "../bench-text.ts";

const VERB = "を確認する。";
const SLIP = "を確認ができる。";

/** 「手順を確認する。」を「手順を確認ができる。」に。「を」で受けた語を受ける動詞が無くなる。 */
const woGaDekiru = (source: string): Plant | undefined =>
  rewriteFirst(
    source,
    (line) => isProse(line) && line.includes(VERB),
    (line) => line.replace(VERB, SLIP),
  );

export const MUTATIONS: readonly Mutation[] = [{ id: "particle-slip", rule: "particle-slip", languages: ["ja"], plant: woGaDekiru }];
