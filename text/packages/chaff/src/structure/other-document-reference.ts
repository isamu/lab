// References the writer makes into another document without naming it again right there. Read only for a reference that has no
// target in this document. Pure.
import type { StructureNode } from "../plugin.ts";

/** A shorter name is too often the end of an ordinary word. */
const MIN_NAME_LENGTH = 3;

/** What parts two references of one list (第三条の四第一項、第三条の五第一項). */
const LIST_GAPS: ReadonlySet<string> = new Set(["、", "，", ",", "・"]);
const SENTENCE_BREAK = /[。\n]/u;

const namesOf = (references: readonly StructureNode[]): readonly string[] => {
  const names = references.flatMap((node) => (typeof node.attrs["document"] === "string" ? [node.attrs["document"]] : []));
  return [...new Set(names)].filter((name) => name.length >= MIN_NAME_LENGTH);
};

/** How far before a reference a name is read. */
const REACH = 60;

/**
 * The references that are another document's: those that cite one (citesOther), those right after a name the document cites
 * another document by (選定療養(平成十八年…告示第四百九十五号)第二条, then 選定療養第二条第四号), and those a coordinator joins, in one sentence, to
 * one of these (…命令第一条の規定に基づき…又は附則第三条の二).
 */
export const otherDocumentReferences = (
  references: readonly StructureNode[],
  source: string,
  citesOther: (node: StructureNode) => boolean,
  coordinators: readonly string[],
): ReadonlySet<StructureNode> => {
  const names = namesOf(references);
  const others = new Set<StructureNode>();
  const followsName = (node: StructureNode): boolean => {
    const before = source.slice(Math.max(0, node.span.start - REACH), node.span.start);
    return names.some((name) => before.endsWith(name));
  };
  const joinsOther = (node: StructureNode, previous: StructureNode | undefined): boolean => {
    if (previous === undefined || !others.has(previous)) return false;
    const gap = source.slice(previous.span.end, node.span.start);
    return !SENTENCE_BREAK.test(gap) && (LIST_GAPS.has(gap.trim()) || coordinators.some((word) => gap.endsWith(word)));
  };
  references.forEach((node, index) => {
    if (citesOther(node) || followsName(node) || joinsOther(node, references[index - 1])) others.add(node);
  });
  return others;
};

const TITLE_ONLY = 1;

/** Whether a numbered heading stands at the top of the document, under its title at most: it may be what 第2章 calls a chapter. */
const numberedAtTop = (tree: StructureNode): boolean => {
  const pending = tree.children.map((node) => ({ node, depth: 0 }));
  for (let visit = pending.pop(); visit !== undefined; visit = pending.pop()) {
    const { node, depth } = visit;
    if (node.kind === "article" && node.attrs["heading"] !== undefined) return true;
    if (node.kind === "section" && depth < TITLE_ONLY) pending.push(...node.children.map((child) => ({ node: child, depth: depth + 1 })));
  }
  return false;
};

const CHAPTER_TARGET = /^ch\d/u;

/**
 * Whether the reference is to a chapter and the document holds nothing a chapter could be: no chapter, and no numbered heading at
 * the top. Such a document's 第2章 is another document's, as 第5条 is in a document with no article.
 */
export const namesAbsentChapter = (tree: StructureNode, hasChapter: boolean): ((node: StructureNode) => boolean) => {
  const chapterless = !hasChapter && !numberedAtTop(tree);
  return (node) => chapterless && CHAPTER_TARGET.test(String(node.attrs["target"] ?? ""));
};
