import { nameSpans } from "../compare/proper-nouns.ts";
import { proseText } from "../measure.ts";
import type { Detector, Finding, ProseDocument, Section, Sentence } from "../plugin.ts";
import {
  distinctiveNames,
  evidenceSpans,
  namesAsEvidence,
  hasNumeral,
  isClaim,
  isConditionHeading,
  isLabelOnly,
  isListEntry,
  isNavigationLine,
  startsWithin,
  statesIntent,
  familyWithSlots,
  type AdviceWords,
  type IntentWords,
} from "./concrete-evidence.ts";
import { isInterviewerLine, tellsFirstHand } from "./concrete-evidence-voice.ts";
import { letteredIndexEntries } from "./lettered-index.ts";

/**
 * 具体物の密度。数値・コード・リンク・引用が 1 つも無い節は、
 * 読み終えても何も持ち帰れない。**少ないほうを指摘する**ので、他の密度 rule と向きが逆。
 */
const CONCRETE = /\d|`|https?:\/\/|(?<![/\\\w.-])[A-Za-z][A-Za-z\d-]+\.[a-z]{2,}\b/u;

/**
 * 見出しのない導入部は、書き出しで呼ぶ。文書の言葉なので、message がどの言語でも混ざらない。
 * 決まった呼び名（「この節」）を置くと、英語の文書の message に日本語が入る。
 */
const OPENING = { word: 4, char: 12 };

const openingOf = (sentence: Sentence | undefined, unit: ProseDocument["lengthUnit"]): string => {
  const text = sentence === undefined ? "" : proseText(sentence);
  const pieces = unit === "word" ? text.split(" ") : Array.from(text);
  const joiner = unit === "word" ? " " : "";
  return pieces.length <= OPENING[unit] ? pieces.join(joiner) : `${pieces.slice(0, OPENING[unit]).join(joiner)}…`;
};

const lowerPatternsOf = (doc: ProseDocument, id: string): string[] => (doc.lexicons[id] ?? []).map((entry) => entry.pattern.toLowerCase());

/** 綴りの数がハイフンでつながる単位（five-hour、ten-mile）。 */
const UNIT_LEXICONS = ["unit-time", "duration-day", "duration-week", "duration-month", "duration-year", "unit-length", "unit-mass"];

const unitsOf = (doc: ProseDocument): string[] => UNIT_LEXICONS.flatMap((id) => lowerPatternsOf(doc, id));

const hasNumeralIn = (section: Section, units: readonly string[]): boolean => section.sentences.some((sentence) => hasNumeral(sentence.tokens ?? [], units));

/** 数字・コード・リンク・ドメイン名が書かれているか、数の語があるか。 */
const concreteIn = (doc: ProseDocument, section: Section, units: readonly string[]): boolean =>
  CONCRETE.test(doc.source.slice(section.span.start, section.span.end)) || hasNumeralIn(section, units) || startsWithin(section.span, doc.links);

/** これより短い節は、具体物があるべきか判断できない。 */
const MIN_SENTENCES = 3;

const adviceWordsOf = (doc: ProseDocument): AdviceWords => ({
  openers: (doc.lexicons["advice-opener"] ?? []).map((entry) => entry.pattern),
  endings: (doc.lexicons["advice-ending"] ?? []).map((entry) => entry.pattern),
});

const intentWordsOf = (doc: ProseDocument): IntentWords => ({
  phrases: (doc.lexicons["intent-phrase"] ?? []).map((entry) => entry.pattern),
  endings: (doc.lexicons["intent-ending"] ?? []).map((entry) => entry.pattern),
});

type SentenceWords = { readonly advice: AdviceWords; readonly intent: IntentWords; readonly firstPerson: readonly string[] };

/**
 * 文の半分以上が問い・指示・見込みや方針・書き手が自分で見聞きしたことの節（質問の一覧、手引き、リスクと対策、答申の提言）は、数字で裏づける主張をしていない。
 * 番号だけの文（a.）は数えない。句点で閉じない箇条書きの項目（確かめる項目の一覧）は、主張でない文に数える。
 */
const mostlyClaims = (sentences: readonly Sentence[], doc: ProseDocument, words: SentenceWords): boolean => {
  const said = sentences.filter((sentence) => !isLabelOnly(sentence));
  const claims = said.filter(
    (sentence) =>
      isClaim(sentence, doc.language, words.advice) &&
      !statesIntent(sentence, words.intent) &&
      !isListEntry(sentence, doc.listSpans) &&
      !tellsFirstHand(sentence.tokens ?? [], words.firstPerson),
  );
  return claims.length * 2 > said.length;
};

export const concreteEvidence: Detector = (doc, options): Finding[] => {
  const entries = letteredIndexEntries(doc.sections);
  const words: SentenceWords = { advice: adviceWordsOf(doc), intent: intentWordsOf(doc), firstPerson: lowerPatternsOf(doc, "first-person-singular") };
  const units = unitsOf(doc);
  const navigation = lowerPatternsOf(doc, "navigation-line");
  const conditionHeadings = lowerPatternsOf(doc, "condition-heading");
  const proseOf = (section: Section): Sentence[] => section.sentences.filter((sentence) => !isNavigationLine(sentence, navigation));
  const sections = doc.sections.filter((section) => {
    const sentences = proseOf(section);
    return (
      sentences.length >= MIN_SENTENCES &&
      !entries.has(section) &&
      !isConditionHeading(section.unlabeledHeading ?? section.heading, conditionHeadings) &&
      !sentences.some((sentence) => isInterviewerLine(sentence.text)) &&
      mostlyClaims(sentences, doc, words)
    );
  });
  const families = new Map(sections.map((section) => [section, familyWithSlots(doc.sections, section)]));
  const familyOf = (section: Section): Section[] => families.get(section) ?? [section];
  const bare = sections.filter((section) => familyOf(section).every((member) => !concreteIn(doc, member, units)));
  // 構造の木と名前は求めるのに手間がかかる。指摘に届かない文書では求めない。
  const spans =
    bare.length < options.limit
      ? []
      : [...evidenceSpans(doc.structure), ...namesAsEvidence(distinctiveNames(doc.sentences, nameSpans(doc)), doc.source, doc.sections)];
  const empty = bare.filter((section) => familyOf(section).every((member) => !startsWithin(member.span, spans)));
  if (empty.length < options.limit) return [];
  return empty.map((section) => ({
    rule: "concrete-evidence-density",
    severity: "info",
    line: 0,
    column: 0,
    quote: section.heading.length > 0 ? section.heading : (section.sentences[0]?.text.trim() ?? ""),
    values: {
      word: section.heading.length > 0 ? section.heading : openingOf(section.sentences[0], doc.lengthUnit),
      count: empty.length,
      total: sections.length,
      limit: options.limit,
      offset: section.span.start,
    },
  }));
};
