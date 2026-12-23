// Seeded particle slips for `yarn bench`: a noun of action between を and ができる, with no verb to take the object, and a
// heading's について without its に, a stray に before こと, and a dropped と before する. Pure and deterministic.
import { isHeading, isProse, rewriteFirst, type Mutation, type Plant } from "../bench-text.ts";

const VERB = "を確認する。";
const SLIP = "を確認ができる。";

/** 「手順を確認する。」を「手順を確認ができる。」に。「を」で受けた語を受ける動詞が無くなる。 */
const woGaDekiru = (source: string): Plant | undefined =>
  rewriteFirst(
    source,
    (line) => isProse(line) && line.includes(VERB),
    (line) => line.replace(VERB, SLIP),
  );

const TOPIC = "について";
const DROPPED = "ついて";

/** 見出しの「〜について」の「に」を落とす。「# 来週の引っ越しについて」を「# 来週の引っ越しついて」に。 */
const tsuiteHeading = (source: string): Plant | undefined =>
  rewriteFirst(
    source,
    (line) => isHeading(line) && line.trimEnd().endsWith(TOPIC),
    (line) => `${line.trimEnd().slice(0, -TOPIC.length)}${DROPPED}`,
  );

const KOTO = "ないことが";
const STRAY = "ないにことが";

/** 述語と「こと」のあいだに「に」を足す。「わからないことがあれば」を「わからないにことがあれば」に。 */
const niKoto = (source: string): Plant | undefined =>
  rewriteFirst(
    source,
    (line) => isProse(line) && line.includes(KOTO),
    (line) => line.replace(KOTO, STRAY),
  );

const TO_SURU = "目標とする";
const DROPPED_TO = "目標する";

/** 「とする」の「と」を落とす。「二秒以内を目標とする」を「二秒以内を目標する」に。 */
const toSuru = (source: string): Plant | undefined =>
  rewriteFirst(
    source,
    (line) => isProse(line) && line.includes(TO_SURU),
    (line) => line.replace(TO_SURU, DROPPED_TO),
  );

export const MUTATIONS: readonly Mutation[] = [
  { id: "particle-slip", rule: "particle-slip", languages: ["ja"], plant: woGaDekiru },
  { id: "particle-slip-tsuite", rule: "particle-slip", languages: ["ja"], plant: tsuiteHeading },
  { id: "particle-slip-ni-koto", rule: "particle-slip", languages: ["ja"], plant: niKoto },
  { id: "particle-slip-to-suru", rule: "particle-slip", languages: ["ja"], plant: toSuru },
];
