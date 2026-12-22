// A short name a document defines in quotes may hold letters ((the "QPV Harbour Company"), "QPV Act" means …). Its definition
// explains the name whole, so letters the document writes only inside such a name wait for no expansion. Letters it also
// writes on their own still do. Pure.
import { escapeRegExp } from "../orthography.ts";
import type { Span } from "../plugin.ts";

const DEFINED_NAME = String.raw`["“](?<name>[^"“”()\n]{3,60})["”]`;
const CAPITALS = /(?<![\p{L}\p{N}_&-])[A-Z][A-Z&-]*[A-Z](?![\p{L}\p{N}_&-])/gu;
/** A capitalised word beside the letters; a defined acronym alone is read elsewhere. */
const HAS_WORD = /(?<!\p{L})\p{Lu}\p{Ll}/u;

const definedNames = (source: string, statements: readonly string[]): string[] => {
  // The bracket may go on with and after the name ((each, a "QPV Unit" and together with …, the "Awards")).
  const bracketed = new RegExp(String.raw`\((?:\p{Ll}{1,12},? ){0,3}${DEFINED_NAME}(?:\)| and )`, "gu");
  const stated = statements.length === 0 ? [] : [new RegExp(String.raw`${DEFINED_NAME},? (?:${statements.map(escapeRegExp).join("|")})(?!\p{L})`, "gu")];
  const names = [bracketed, ...stated].flatMap((pattern) => [...source.matchAll(pattern)].map((match) => match.groups?.["name"] ?? ""));
  return [...new Set(names)].filter((name) => HAS_WORD.test(name) && name.search(CAPITALS) >= 0);
};

/** Where the source writes the word or its plural (QPU, QPUs; Harbour QPU, Harbour QPUs). */
const spansOfWord = (source: string, word: string): Span[] =>
  [...source.matchAll(new RegExp(String.raw`(?<![\p{L}\p{N}_&-])${escapeRegExp(word)}s?(?![\p{L}\p{N}_&-])`, "gu"))].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));

const isInside = (spans: readonly Span[], inner: Span): boolean => spans.some((span) => span.start <= inner.start && inner.end <= span.end);

/**
 * Every place the document writes letters that stand only inside names it defines. statements are the words of a definition
 * (means).
 */
export const definedNameSpans = (source: string, statements: readonly string[]): Span[] => {
  const names = definedNames(source, statements);
  const nameSpans = names.flatMap((name) => spansOfWord(source, name));
  const letters = new Set(names.flatMap((name) => name.match(CAPITALS) ?? []));
  return [...letters]
    .map((word) => spansOfWord(source, word))
    .filter((uses) => uses.every((use) => isInside(nameSpans, use)))
    .flat();
};
