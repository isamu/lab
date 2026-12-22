// A rule document that names itself (本規則, この規程) with a word other than the one its title ends in (賃金規程). The
// self-names and the word each stands for (its group) come from the language package's word list.
import { frontMatterValues } from "../front-matter.ts";
import { isWithinAny, quotedSpans } from "../quoted-span.ts";
import { quoteAt } from "./structure-tree.ts";
import type { Detector, Finding, LexiconEntry, ProseDocument, Span } from "../plugin.ts";

type SelfName = { readonly written: string; readonly word: string; readonly offset: number };

/** A self-name joined to the word before it is part of a longer word (基本規則, 相当規則). */
const JOINED_BEFORE = /[\p{Script=Han}\p{Script=Katakana}ーA-Za-z0-9０-９Ａ-Ｚａ-ｚ]/u;
/** A bracketed note after a title's last word (（案）, (改訂版)), read off from its closing bracket. */
const NOTE_CLOSE_TO_OPEN: Readonly<Record<string, string>> = { "）": "（", ")": "(", "】": "【", "］": "［" };
const SPACING = /\s/gu;
/** A plain first line read as a title is short and is not a sentence. */
const PLAIN_TITLE_MAX_LENGTH = 40;
const SENTENCE_END = /[。．！？]/u;

const wordsOf = (entries: readonly LexiconEntry[]): string[] => [...new Set(entries.flatMap((entry) => entry.group ?? []))].sort((a, b) => b.length - a.length);

/** The name without its spacing (就 業 規 則) and the bracketed notes at its end. */
const bareName = (name: string): string => {
  const spaceless = name.replace(SPACING, "");
  const open = NOTE_CLOSE_TO_OPEN[spaceless.at(-1) ?? ""];
  const start = open === undefined ? -1 : spaceless.lastIndexOf(open);
  return start <= 0 ? spaceless : bareName(spaceless.slice(0, start));
};

/** The rule-document word a name ends in (賃金規程 → 規程). */
const endingWord = (name: string, words: readonly string[]): string | undefined => {
  const bare = bareName(name);
  return words.find((word) => bare.endsWith(word));
};

const plainFirstLine = (source: string): string | undefined => {
  const line = source.split("\n").find((text) => text.trim() !== "");
  if (line === undefined || line.startsWith("#") || line.startsWith("---")) return undefined;
  return line.length <= PLAIN_TITLE_MAX_LENGTH && !SENTENCE_END.test(line) ? line : undefined;
};

/** The names the document gives itself: front matter's title, its top headings, or a plain first line standing for a title. */
const ownNames = (doc: ProseDocument): string[] => {
  const headings = doc.markup?.headings ?? [];
  const top = Math.min(...headings.map((heading) => heading.depth));
  const named = [...frontMatterValues(doc.source, "title"), ...headings.filter((heading) => heading.depth === top).map((heading) => heading.text)];
  const plain = plainFirstLine(doc.source);
  return plain === undefined ? named : [...named, plain];
};

const selfNamesIn = (text: string, entries: readonly LexiconEntry[], quoted: readonly Span[]): SelfName[] =>
  entries.flatMap((entry) =>
    [...text.matchAll(new RegExp(entry.pattern, "gu"))]
      .map((match) => ({ written: entry.pattern, word: entry.group ?? "", offset: match.index }))
      .filter((name) => !JOINED_BEFORE.test(text[name.offset - 1] ?? ""))
      .filter((name) => !isWithinAny(quoted, { start: name.offset, end: name.offset + name.written.length })),
  );

const finding = (first: SelfName, count: number, title: string, source: string): Finding => ({
  rule: "self-name-mismatch",
  severity: "info",
  line: 0,
  column: 0,
  quote: quoteAt(source, first.offset),
  values: { written: first.written, title, count, offset: first.offset },
});

export const selfNameMismatch: Detector = (doc, options): Finding[] => {
  const entries = options.lexicon ?? [];
  const words = wordsOf(entries);
  const titleWords = ownNames(doc).flatMap((name) => endingWord(name, words) ?? []);
  const title = titleWords[0];
  if (title === undefined) return [];
  const text = doc.prose ?? doc.source;
  const others = selfNamesIn(text, entries, quotedSpans(text))
    .filter((name) => !titleWords.includes(name.word))
    .sort((a, b) => a.offset - b.offset);
  const firsts = others.filter((name, index) => others.findIndex((other) => other.word === name.word) === index);
  return firsts.map((first) => finding(first, others.filter((name) => name.word === first.word).length, title, doc.source));
};
