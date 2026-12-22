import type { StructureNode } from "../plugin.ts";

// 箇条書きで書いた項と号。規程は条の下の項を「1. 」「２．」の箇条書きで書き、項の下の号を一段深い「1.」「(1)」で書くことがあり、木はそれを読まない。

/** 行頭の箇条書きの番号（「1. 」「２．」）。前の空白（全角も）を飛ばし、全角の数字と点も読む。 */
const LIST_MARK = /^[ \t\u3000]*(?<n>[0-9０-９]{1,3})[.．]/u;
/** 号の印: 「1.」のほか「(1)」「（１）」「1)」「①」。 */
const ITEM_MARK = /^[ \t\u3000]*(?:(?<n>[0-9０-９]{1,3})[.．)）]|[(（](?<p>[0-9０-９]{1,3})[)）]|(?<c>[①-⑳]))/u;
const CIRCLED_ONE = "①".codePointAt(0) ?? 0;
/** 字下げの幅。タブは空白 4 つ、全角の空白は 2 つに数える。 */
const INDENT_WIDTH: Readonly<Record<string, number>> = { "\t": 4, "\u3000": 2 };

/** 本文の行頭に箇条書きで書かれた番号。全角は半角の数にする（「２．」は 2）。Pure. */
export const listedNumbers = (body: string): ReadonlySet<number> =>
  new Set(
    body.split("\n").flatMap((line) => {
      const written = LIST_MARK.exec(line)?.groups?.["n"];
      return written === undefined ? [] : [Number(written.normalize("NFKC"))];
    }),
  );

/** 「3.3」を条の番地「3」と項の番号 3 に分ける。項の先まで指す（3.3.1）か、項が数でなければ undefined。Pure. */
export const articleParagraph = (target: string): { readonly article: string; readonly paragraph: number } | undefined => {
  const parts = target.split(".");
  const [article, paragraph] = parts;
  if (parts.length !== 2 || article === undefined || paragraph === undefined || !/^\d{1,3}$/u.test(paragraph)) return undefined;
  return { article, paragraph: Number(paragraph) };
};

/** 条の箇条書き: 項の番号と、項ごとの号の番号。 */
export type ListedArticle = { readonly paragraphs: ReadonlySet<number>; readonly items: ReadonlyMap<number, ReadonlySet<number>> };

type Mark = { readonly indent: number; readonly number: number; readonly dotted: boolean };

const indentOf = (line: string): number => [...(/^[ \t\u3000]*/u.exec(line)?.[0] ?? "")].reduce((width, char) => width + (INDENT_WIDTH[char] ?? 1), 0);

const markOf = (line: string): Mark | undefined => {
  const groups = ITEM_MARK.exec(line)?.groups;
  if (groups === undefined) return undefined;
  const circled = groups["c"]?.codePointAt(0);
  const written = groups["n"] ?? groups["p"];
  const number = circled === undefined ? Number(written?.normalize("NFKC")) : circled - CIRCLED_ONE + 1;
  return { indent: indentOf(line), number, dotted: LIST_MARK.test(line) };
};

type Row = { readonly mark: Mark | undefined; readonly text: boolean };

/**
 * 項を始める行かを決める。項は一番浅い「1.」の行。ただし番号の無い第 1 項（「休日は、次のとおりとする。」）の後に
 * 「1.」から始まる並びは、第 1 項の号。第 2 項から始まる並び（「2.」）なら項。
 */
const paragraphTest = (rows: readonly Row[]): ((mark: Mark) => boolean) => {
  const dotted = rows.flatMap((row) => (row.mark?.dotted === true ? [row.mark] : []));
  const top = Math.min(...dotted.map((mark) => mark.indent));
  const firstMarked = rows.findIndex((row) => row.mark !== undefined);
  const lead = rows.slice(0, firstMarked === -1 ? rows.length : firstMarked).some((row) => row.text);
  const itemsOfFirst = lead && dotted.find((mark) => mark.indent === top)?.number === 1;
  return (mark) => !itemsOfFirst && mark.dotted && mark.indent === top;
};

/** 項ごとの号。号は項の中の印のうち一番浅いもの。その下の細目（号の中の「1.」）は号に数えない。 */
const itemsOf = (rows: readonly Row[]): Map<number, Set<number>> => {
  const opensParagraph = paragraphTest(rows);
  const marksByParagraph = new Map<number, Mark[]>();
  rows.reduce((paragraph, row) => {
    if (row.mark === undefined) return paragraph;
    if (opensParagraph(row.mark)) return row.mark.number;
    marksByParagraph.set(paragraph, [...(marksByParagraph.get(paragraph) ?? []), row.mark]);
    return paragraph;
  }, 1);
  return new Map(
    [...marksByParagraph].map(([paragraph, marks]) => {
      const shallowest = Math.min(...marks.map((mark) => mark.indent));
      return [paragraph, new Set(marks.filter((mark) => mark.indent === shallowest).map((mark) => mark.number))];
    }),
  );
};

/** 条の本文（見出しの行を除く）の箇条書き。Pure. */
export const listedArticle = (body: string): ListedArticle => {
  const rows = body
    .split("\n")
    .slice(1)
    .map((line) => ({ mark: markOf(line), text: line.trim() !== "" }));
  return { paragraphs: listedNumbers(body), items: itemsOf(rows) };
};

const merged = (left: ListedArticle | undefined, right: ListedArticle): ListedArticle => {
  if (left === undefined) return right;
  const items = new Map([...left.items].map(([paragraph, numbers]) => [paragraph, new Set(numbers)]));
  right.items.forEach((numbers, paragraph) => items.set(paragraph, new Set([...(items.get(paragraph) ?? []), ...numbers])));
  return { paragraphs: new Set([...left.paragraphs, ...right.paragraphs]), items };
};

/**
 * 木が項も号も一つも読まなかった条ごとの箇条書き。条の本文は一度だけ読む。同じ番地の条が二つあれば、どちらかに書いてあればよい。
 * nodes は木を平らにしたもの。Pure.
 */
export const listedArticles = (nodes: readonly StructureNode[], source: string): ReadonlyMap<string, ListedArticle> => {
  const byArticle = new Map<string, ListedArticle>();
  nodes
    .filter((node) => node.kind === "article" && !node.children.some((child) => child.kind === "item"))
    .forEach((article) => {
      byArticle.set(article.address, merged(byArticle.get(article.address), listedArticle(source.slice(article.span.start, article.span.end))));
    });
  return byArticle;
};

/** 参照（第3条第3項、第3条第2項第1号）の項や号を、その条の箇条書きが書いているか。Pure. */
export const isListedParagraph = (target: string, listed: ReadonlyMap<string, ListedArticle>): boolean => {
  const [article, paragraph, item, ...rest] = target.split(".");
  if (article === undefined || paragraph === undefined || rest.length > 0) return false;
  const written = listed.get(article);
  if (item === undefined) return articleParagraph(target) !== undefined && written?.paragraphs.has(Number(paragraph)) === true;
  return /^\d{1,3}$/u.test(paragraph) && written?.items.get(Number(paragraph))?.has(Number(item)) === true;
};
