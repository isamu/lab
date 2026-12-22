/** - で繋いだ略語（RT-PCR）の部品。繋いでいなければ、その語だけ。 */
export const partsOf = (acronym: string): string[] => acronym.split("-");

/**
 * 略語が説明済みか。- で繋いだ語は、繋いだ形のまま説明されているか、部品がどれも説明済みなら説明済み。
 * US-EU は US も EU も通じるので指摘しない。RT-PCR は RT がどこにも説明されていないので、繋いだ形で指摘する。
 */
export const isExplained = (acronym: string, explainedAlone: (word: string) => boolean): boolean =>
  explainedAlone(acronym) || partsOf(acronym).every(explainedAlone);

/**
 * 接頭辞を頭に付けた語（NON-COGS）を、後ろの略語の方で数えるか。後ろの部品がどれも説明済みか単独でも現れるなら、指摘はそちらが受ける。
 * 略語どうしを繋いだ語（GSA-IT、DNA-RNA）は、部品が単独で現れても一つの名前のことがあるので、繋いだ形で数える。
 */
export const isCoveredByParts = (acronym: string, covered: (word: string) => boolean, prefixes: ReadonlySet<string>): boolean => {
  const [head = "", ...rest] = partsOf(acronym);
  return rest.length > 0 && prefixes.has(head.toLowerCase()) && rest.every(covered);
};
