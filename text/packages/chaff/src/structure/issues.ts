import type { StructureNode } from "../plugin.ts";
import { writtenReading } from "./written-resolve.ts";
import { partAt } from "./attached-parts.ts";
import { nameBeforeDefinition } from "./restated-name.ts";
import { namedTargets, pointsToNamedSection } from "./section-names.ts";
import { listedTags } from "./listed-tags.ts";
import { namesAbsentUnit, withinAbsentUnit } from "./unit-word.ts";
import { isListedParagraph, listedParagraphsByArticle } from "./listed-paragraph.ts";
import { referencesInCitedDocuments } from "./cited-document-section.ts";
import { citedElsewhereReader } from "./cited-elsewhere.ts";
import { namesAbsentChapter, otherDocumentReferences } from "./other-document-reference.ts";
import { referenceListSpans } from "../reference-lists.ts";

// 木だけで決まる誤り。参照先が無い、番号が飛ぶ・重なる、同じ語を二度定義する。
// 意味の食い違いは判定しない。書いてあることから機械で決まるものだけを出す。

/** variant は、rule の messages から文を選ぶ鍵。無ければ message。 */
export type StructureIssue = { readonly offset: number; readonly values: Readonly<Record<string, string | number>>; readonly variant?: string };

const NUMBERED: ReadonlySet<string> = new Set(["chapter", "article", "item"]);

/** 木を上から順に平らにする。文書の中での順番と同じになる。再帰にしないのは、深い木でスタックを使い切らないため。 */
export const inDocumentOrder = (tree: StructureNode): StructureNode[] => {
  const order: StructureNode[] = [];
  const pending: StructureNode[] = [tree];
  while (pending.length > 0) {
    const node = pending.pop();
    if (node === undefined) break;
    order.push(node);
    pending.push(...node.children.toReversed());
  }
  return order;
};

const textOf = (node: StructureNode, key: string): string => {
  const value = node.attrs[key];
  return value === undefined ? "" : String(value);
};

/**
 * 参照がこの文書のどこかを指しているか。fallback は言語パッケージが付ける別の行き先で、
 * 日本語の「第4条第1項」は、番号の無い第 1 項を持つ第4条を指しうる。
 */
const resolves = (node: StructureNode, addresses: ReadonlySet<string>, chapters: Chapters): boolean =>
  addresses.has(textOf(node, "target")) ||
  (node.attrs["fallback"] !== undefined && chapterReading(textOf(node, "target"), chapters).fallback && addresses.has(fallbackKey(node)));

/**
 * fallbackLabel があれば、fallback はその見出しの番号で書かれた節点だけに当たる。
 * 「第3章」の fallback 3 は「## 3. 構成」には当たり、同じ番地の「第3条」には当たらない。
 */
const labelled = (address: string, label: string): string => `${address}\u0000${label}`;
const fallbackKey = (node: StructureNode): string =>
  node.attrs["fallbackLabel"] === undefined ? textOf(node, "fallback") : labelled(textOf(node, "fallback"), textOf(node, "fallbackLabel"));

/** 見出しの下の章（h1/ch9）は、見出しの番地を除いた ch9 でも指せる。本文の「第9章」は見出しの番地を書かない。 */
const addressesOf = (node: StructureNode): string[] =>
  node.kind === "chapter" && node.address.includes("/") ? [node.address, node.address.slice(node.address.lastIndexOf("/") + 1)] : [node.address];

const keysOf = (node: StructureNode): string[] => addressesOf(node).flatMap((address) => [address, labelled(address, textOf(node, "label"))]);

/** An address without its numbers: the kind of unit it names (ch9 and ch10 are both ch). */
const unitOf = (address: string): string => address.replaceAll(/[\d.]+/gu, "");

/** The document's chapters: their addresses, and whether the one chapter is the document itself (its title, first of all). */
export type Chapters = { readonly addresses: readonly string[]; readonly titled: boolean };

/**
 * How a document's chapters bear on a reference to a chapter (第9章, Chapter 9). Pure.
 *   fallback: whether the reference may fall back to a numbered section ("## 9. …"). Only in a document with no chapter:
 *     where chapters are written, a chapter reference names a chapter, and section 9 is not chapter 9.
 *   elsewhere: the reference names a chapter of another file. A document that is one chapter (第10章 as its title, a series
 *     of one chapter per file) holds no other chapter, so 第9章 is the next file's. Its own chapter is still its own.
 */
export const chapterReading = (target: string, chapters: Chapters): { readonly fallback: boolean; readonly elsewhere: boolean } => {
  const shortAddresses = chapters.addresses.map((address) => address.slice(address.lastIndexOf("/") + 1));
  const toChapter = new Set(shortAddresses.map(unitOf)).has(unitOf(target));
  const series = chapters.titled && chapters.addresses.length === 1 && !shortAddresses.includes(target);
  return { fallback: !toChapter, elsewhere: toChapter && series };
};

/** A chapter is the document's title when it is not under another heading (ch10, not h1/ch1) and nothing numbered comes before it. */
const chaptersOf = (nodes: readonly StructureNode[]): Chapters => {
  const chapters = nodes.filter((node) => node.kind === "chapter");
  const first = nodes.find((node) => NUMBERED.has(node.kind));
  const titled = chapters.length === 1 && first === chapters[0] && !(first?.address.includes("/") ?? true);
  return { addresses: chapters.map((node) => node.address), titled };
};

/** What may stand between a chapter and the reference it qualifies: nothing (第1章第2条) or の (第1章の第2条). A list mark (第1章、第2条) names two. */
const QUALIFIER_GAPS: ReadonlySet<string> = new Set(["", "の"]);

/**
 * The references that point into another file: a chapter reference read as elsewhere (chapterReading), and the reference
 * right after one, which it qualifies (第1章の第2条 is article 2 of that other chapter).
 */
const elsewhereReferences = (nodes: readonly StructureNode[], source: string): ReadonlySet<StructureNode> => {
  const chapters = chaptersOf(nodes);
  const references = nodes.filter((node) => node.kind === "reference");
  const elsewhere = new Set<StructureNode>();
  references.forEach((node, index) => {
    const before = references[index - 1];
    const qualified = before !== undefined && elsewhere.has(before) && QUALIFIER_GAPS.has(source.slice(before.span.end, node.span.start).trim());
    if (qualified || chapterReading(textOf(node, "target"), chapters).elsewhere) elsewhere.add(node);
  });
  return elsewhere;
};

/**
 * 他の文書を指す参照か。citedTag（"[HTTP-CACHING]"）は、書き方だけでは差し込み欄の "[BUYER-1]" と見分けられないので、
 * 文書がその語を一覧に載せているときだけ他の文書の名とみなす。
 */
const citesOtherDocument =
  (listed: ReadonlySet<string>) =>
  (node: StructureNode): boolean =>
    node.attrs["document"] !== undefined || (node.attrs["citedTag"] !== undefined && listed.has(textOf(node, "citedTag")));

const numbering = (node: StructureNode): unknown => node.attrs["numbering"];

/**
 * The numberings the document's own units are written with (Article, Section). A paper heads its units with bare
 * numbers ("## 2 Methods"); its own numbering is then one whose references mostly resolve ("Section 2"), so an
 * "Article 14" it also names as another document's, with most of its kind pointing nowhere here, is that document's.
 */
const ownNumberings = (nodes: readonly StructureNode[], resolvesHere: (node: StructureNode) => boolean): ReadonlySet<unknown> => {
  const worded = nodes.flatMap((node) => (node.kind === "article" && node.numbering !== undefined ? [node.numbering] : []));
  if (worded.length > 0) return new Set(worded);
  const references = nodes.filter((node) => node.kind === "reference" && typeof numbering(node) === "string");
  const kinds = [...new Set(references.map(numbering))];
  return new Set(
    kinds.filter((kind) => {
      const ofKind = references.filter((node) => numbering(node) === kind);
      return ofKind.filter(resolvesHere).length * 2 > ofKind.length;
    }),
  );
};

/**
 * 参照の番地が木に無い。他の文書の名前が付いた参照（民法第709条、Section 9 of the Master Agreement）は引かない。
 * 条を 1 つも持たない文書も見ない。他の文書を指しているだけかもしれない。
 */
export const danglingReferences = (
  tree: StructureNode,
  source: string,
  nameNouns: readonly string[] = [],
  referenceListHeadings: readonly string[] = [],
  coordinators: readonly string[] = [],
): StructureIssue[] => {
  const nodes = inDocumentOrder(tree);
  // 参照は条を指す。条を一つも持たない文書（契約書に付ける承諾書のひな形など）の「契約書第6条」は、別の文書の条。
  if (!nodes.some((node) => node.kind === "article")) return [];
  const tagged = nodes.some((node) => node.attrs["citedTag"] !== undefined);
  const citesOther = citesOtherDocument(tagged ? listedTags(source) : new Set());
  const addresses = new Set(nodes.filter((node) => NUMBERED.has(node.kind)).flatMap(keysOf));
  // Section で組んだ法令が "Articles 13 to 21 of the UK GDPR" と別の文書の Article を名指ししていれば、名の無い "Article 6(3)" もそちら。
  // 名指しがあれば、名の無い "Article 9" が書き間違いか向こうの条かは区別できないので黙る。名指しが無い文書では報告する。
  const chapters = chaptersOf(nodes);
  const numberings = ownNumberings(nodes, (node) => !citesOther(node) && resolves(node, addresses, chapters));
  const citedElsewhere = new Set(nodes.filter((node) => node.kind === "reference" && citesOther(node)).map(numbering));
  const otherNumbering = (node: StructureNode): boolean =>
    numberings.size > 0 && typeof numbering(node) === "string" && !numberings.has(String(numbering(node))) && citedElsewhere.has(numbering(node));
  const articleLabels = nodes.filter((node) => node.kind === "article").map((node) => textOf(node, "label"));
  const unitLabels = nodes.filter((node) => NUMBERED.has(node.kind)).map((node) => textOf(node, "label"));
  const elsewhere = elsewhereReferences(nodes, source);
  const quoted = referencesInCitedDocuments(tree);
  const references = nodes.filter((node) => node.kind === "reference");
  const named = namedTargets(references, source, nameNouns);
  const citedElsewhereToo = citedElsewhereReader(references, citesOther, (address) => addresses.has(address));
  const unresolved = references
    .filter((node) => !citesOther(node) && !otherNumbering(node) && !pointsToNamedSection(node, named) && !citedElsewhereToo(node))
    .filter((node) => !namesAbsentUnit(node, articleLabels) && !withinAbsentUnit(node, unitLabels) && !elsewhere.has(node))
    .filter((node) => !quoted.has(node) && !resolves(node, addresses, chapters));
  // 規程は条の下の項を箇条書き（「1. 」「２．」）で書くことがあり、木はそれを項として読まない。条の本文は、要るときに一度だけ読む。
  const listed = unresolved.length === 0 ? new Map() : listedParagraphsByArticle(nodes, source);
  // 平文の契約は見出しを「9. Indemnification.」と本文の形で書き、木はそれを番地にしない。残った参照があるときだけ読む。
  const written = unresolved.length === 0 ? undefined : writtenReading(nodes, source);
  const writtenAddresses = new Set(written?.addresses);
  // 文献一覧の項目は他の著作を引く。そこの "pp. Article 81" は雑誌の論文番号で、この文書の条ではない。
  const lists = unresolved.length === 0 ? [] : referenceListSpans(source, referenceListHeadings);
  const others = unresolved.length === 0 ? new Set() : otherDocumentReferences(references, source, citesOther, coordinators);
  const absentChapter = namesAbsentChapter(tree, chapters.addresses.length > 0);
  return unresolved
    .filter((node) => !others.has(node) && !absentChapter(node))
    .filter((node) => !lists.some((span) => span.start <= node.span.start && node.span.start < span.end))
    .filter((node) => !isListedParagraph(textOf(node, "target"), listed))
    .filter((node) => !writtenAddresses.has(textOf(node, "target")) && written?.subdivision(node) !== true)
    .map((node) => ({ offset: node.span.start, values: { label: textOf(node, "label"), target: textOf(node, "target") } }));
};

/**
 * 参照が指す節点。danglingReferences と同じ引き方（番地、章の短い番地、fallback）で、番号の付いたまとまりを引く。
 * 同じ鍵の節点が二つ以上ある（番号の振り直しや別表の条）ときは、どれを指すのか決まらないので undefined。
 */
export const referenceResolver = (tree: StructureNode, source: string): ((reference: StructureNode) => StructureNode | undefined) => {
  const nodes = inDocumentOrder(tree);
  const chapters = chaptersOf(nodes);
  const elsewhere = elsewhereReferences(nodes, source);
  const byKey = new Map<string, StructureNode | null>();
  inDocumentOrder(tree)
    .filter((node) => NUMBERED.has(node.kind))
    .forEach((node) => keysOf(node).forEach((key) => byKey.set(key, byKey.has(key) && byKey.get(key) !== node ? null : node)));
  const resolve = (reference: StructureNode): StructureNode | undefined => {
    if (elsewhere.has(reference)) return undefined;
    const target = byKey.get(textOf(reference, "target"));
    if (target !== undefined) return target ?? undefined;
    const fallback = reference.attrs["fallback"] !== undefined && chapterReading(textOf(reference, "target"), chapters).fallback;
    return fallback ? (byKey.get(fallbackKey(reference)) ?? undefined) : undefined;
  };
  // Article 6 は Section 6 ではない。番号の書き方が両方にあって違えば、別の文書の条かもしれないので引かない。
  return (reference) => {
    const target = resolve(reference);
    const written = numbering(reference);
    return target === undefined || typeof written !== "string" || target.numbering === undefined || target.numbering === written ? target : undefined;
  };
};

/** choice: the division, one of several to choose from, that holds the definition (undefined when the text keeps it whatever is chosen). */
type Definition = { readonly node: StructureNode; readonly article: string; readonly choice: StructureNode | undefined };

/** 定義を文書の順に、それが置かれた条の番地と、選ぶ条項の中ならその条項と一緒に並べる。範囲を限った定義は、その条の中でだけ比べるため。 */
const definitionsInOrder = (tree: StructureNode, isChoice: (node: StructureNode) => boolean): Definition[] => {
  const found: Definition[] = [];
  const pending: Definition[] = [{ node: tree, article: "", choice: undefined }];
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined) break;
    if (current.node.kind === "definition") found.push(current);
    const article = current.node.kind === "article" ? current.node.address : current.article;
    const choice = current.choice ?? (current.node.kind !== "definition" && isChoice(current.node) ? current.node : undefined);
    current.node.children.toReversed().forEach((child) => pending.push({ node: child, article, choice }));
  }
  return found;
};

/**
 * 同じ語の二度目以降の定義。どちらが正しいかは決めず、両方の場所を示す。
 * 範囲を限った定義（この条において「X」とは）は、同じ条の中でだけ比べる。別の条で定義し直すのは正しい書き方。
 * 添付した文書（partStarts から始まる Exhibit A など）は別の文書なので、その中の定義はその中でだけ比べる。
 * 同じ名前の後ろの括弧で同じ語を定義し直したもの（件名と本文の Financial Crimes Enforcement Network ("FinCEN")）は、
 * 一つの定義を書き直しただけで食い違えないので言わない。名前は source から読む。
 * ひな形の選ぶ条項（オプション1、オプション2）の中の定義は、選ばなければ消える。先の定義が消えうるなら、後の定義は二度目と決まらない。
 * そこで選ぶ条項の中の定義は、どれを選んでも残る定義と、同じ条項の中の定義とだけ比べる。
 * isOthers の定義（引き写した法律の条文の中の定義、前の語を受けるだけの語）は、この文書の語の定義ではないので比べない。
 */
export const duplicateDefinitions = (
  tree: StructureNode,
  partStarts: readonly number[] = [],
  source = "",
  isChoice: (node: StructureNode) => boolean = () => false,
  isOthers: (node: StructureNode) => boolean = () => false,
): StructureIssue[] => {
  const first = new Map<string, StructureNode>();
  return definitionsInOrder(tree, isChoice).flatMap(({ node, article, choice }) => {
    if (isOthers(node)) return [];
    const term = textOf(node, "term");
    const within = node.attrs["within"] === undefined ? article : textOf(node, "within");
    const scoped = node.attrs["scope"] === "local" ? `${within}\u0000${term}` : term;
    const key = `${partAt(partStarts, node.span.start)}\u0000${scoped}`;
    const choiceKey = choice === undefined ? undefined : `${choice.span.start}\u0000${key}`;
    const earlier = first.get(key) ?? (choiceKey === undefined ? undefined : first.get(choiceKey));
    if (earlier === undefined) {
      first.set(choiceKey ?? key, node);
      return [];
    }
    const name = nameBeforeDefinition(source, node);
    if (name !== undefined && name === nameBeforeDefinition(source, earlier)) return [];
    return [{ offset: node.span.start, values: { term, first: earlier.line } }];
  });
};
