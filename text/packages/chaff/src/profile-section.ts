import type { LexiconEntry, Section, Sentence, Token } from "./plugin.ts";

// A section headed by a person's name with an honorific (山田花子さん, 山田氏) that opens on the person's occupation alone
// (イラストレーター。) is a profile of a contributor. Profiles are written in the plain form by convention, whatever the register
// of the page around them, so their sentences are not compared with the page's. Pure.

/** Parts of speech of a sentence that only names something (イラストレーター。, 料理研究家・管理栄養士。). */
const NAMING_POS: ReadonlySet<string> = new Set(["NOUN", "PROPN", "PUNCT", "SYM"]);

const namesOnly = (tokens: readonly Token[] | undefined): boolean =>
  tokens !== undefined && tokens.some((token) => token.pos === "NOUN" || token.pos === "PROPN") && tokens.every((token) => NAMING_POS.has(token.pos));

const endsWithHonorific = (heading: string, suffixes: readonly LexiconEntry[]): boolean => {
  const words = heading.trim();
  return suffixes.some((entry) => words.length > entry.pattern.length && words.endsWith(entry.pattern));
};

/** Whether the section is a person's profile: its heading ends on an honorific and its first sentence only names an occupation. */
export const isProfileSection = (section: Section, suffixes: readonly LexiconEntry[]): boolean =>
  endsWithHonorific(section.unlabeledHeading ?? section.heading, suffixes) && namesOnly(section.firstSentence?.tokens);

/** The sentences of every profile section. suffixes is the person-suffix lexicon (さん, 氏). */
export const profileSentences = (sections: readonly Section[], suffixes: readonly LexiconEntry[]): Set<Sentence> =>
  new Set(sections.filter((section) => isProfileSection(section, suffixes)).flatMap((section) => section.sentences));
