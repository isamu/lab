// Seeded keigo mistakes for `yarn bench`: an honorific put on the act of the writer's own side. Pure and deterministic.
import { isProse, rewriteFirst, type Mutation, type Plant } from "../bench-text.ts";

const HUMBLE = "の担当者が御社へ伺います";
const HONORIFIC = "の担当者が御社へお越しになります";

/** 自分の側の人の動作の謙譲語を、尊敬語にする。「当社の担当者が御社へ伺います」を「お越しになります」に。 */
const honorificForOwnSide = (source: string): Plant | undefined =>
  rewriteFirst(
    source,
    (line) => isProse(line) && line.includes(HUMBLE),
    (line) => line.replace(HUMBLE, HONORIFIC),
  );

export const MUTATIONS: readonly Mutation[] = [{ id: "honorific-for-own-side", rule: "honorific-for-own-side", languages: ["ja"], plant: honorificForOwnSide }];
