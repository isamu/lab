import type { Section, Sentence, StructureNode } from "../plugin.ts";
import { inDocumentOrder } from "../structure/issues.ts";

const DIGITS = new Set("0123456789０１２３４５６７８９");
const NUMBER_CLOSERS = new Set("．.:：");

/** 例に番号を振った節がこれだけ並べば、ひな形に沿って書いた例の並び。 */
const MIN_SIBLINGS = 3;

/** ひな形の語句が一つの節に出る回数の上限。結論の文を言い直すこと（for purchases, the requirement starts …）はある。 */
const PER_SECTION = 2;

type Heading = Pick<Section, "heading" | "sentences">;

type Outlined = Pick<Section, "heading" | "depth" | "sentences">;

/** 番号で終わる見出し（Example 3、事例 2、ケース４）の、番号の前の名前。並んだ節の共通の名前。 */
const stemOf = (heading: string): string | undefined => {
  const chars = [...heading.trim()];
  if (NUMBER_CLOSERS.has(chars.at(-1) ?? "")) chars.pop();
  const digitsAt = chars.findLastIndex((char) => !DIGITS.has(char)) + 1;
  const stem = chars.slice(0, digitsAt).join("").trim().toLowerCase();
  return digitsAt === chars.length || stem === "" ? undefined : stem;
};

/**
 * 例の名前（語彙表 ngram-example-heading: Example、事例）に番号を振った節の並びに入る文と、その文の節。並びに入らない文は持たない。
 * 手順や施策に番号を振った節（手順1、施策2）は書き手が一つずつ書く本文で、ひな形の例ではないので並びにしない。
 */
export const numberedSiblingsOf = (sections: readonly Heading[], exampleNames: readonly string[]): ReadonlyMap<Sentence, Heading> => {
  const names = new Set(exampleNames.map((name) => name.toLowerCase()));
  const byStem = new Map<string, Heading[]>();
  sections.forEach((section) => {
    const stem = stemOf(section.heading);
    if (stem !== undefined && names.has(stem)) byStem.set(stem, [...(byStem.get(stem) ?? []), section]);
  });
  const owners = new Map<Sentence, Heading>();
  [...byStem.values()]
    .filter((siblings) => siblings.length >= MIN_SIBLINGS)
    .forEach((siblings) => siblings.forEach((section) => section.sentences.forEach((sentence) => owners.set(sentence, section))));
  return owners;
};

/** 見出しを比べる形。前後の空白と終わりのコロンを除き、大文字と小文字をそろえる（Description: と description）。 */
const headingKey = (heading: string): string =>
  heading
    .trim()
    .replace(/[:：]$/u, "")
    .replace(/\s+/gu, " ")
    .toLowerCase();

/**
 * 欄の名前の見出し（Description:、Project Status:）。報告の書式の欄で、報告ごとに同じ欄を埋める。コロンの無い札（【アドバイス等】）の下は
 * 書き手が項目ごとに書く本文で、同じ説明を写せば言い直しになる。
 */
const FIELD_HEADING = /[:：]\s*$/u;

/** 節のすぐ下の小見出しの並び（一段深い節の見出し）。小見出しが無ければ空。 */
const outlineOf = (sections: readonly Outlined[], index: number): string => {
  const depth = sections[index]?.depth ?? 0;
  const after = sections.slice(index + 1);
  const end = after.findIndex((section) => section.depth <= depth);
  return (end === -1 ? after : after.slice(0, end))
    .filter((section) => section.depth === depth + 1)
    .map((section) => headingKey(section.heading))
    .join("\n");
};

/** key ごとに束ねた節のうち、MIN_SIBLINGS 以上並ぶ束。 */
const groupsOf = (sections: readonly Outlined[], keyOf: (section: Outlined, index: number) => string): Outlined[][] => {
  const byKey = new Map<string, Outlined[]>();
  sections.forEach((section, index) => {
    const key = keyOf(section, index);
    if (key !== "") byKey.set(key, [...(byKey.get(key) ?? []), section]);
  });
  return [...byKey.values()].filter((group) => group.length >= MIN_SIBLINGS);
};

/**
 * 同じ形を繰り返す節の文と、その文の節。同じ欄の名前の見出しの節（報告ごとの Description:）と、すぐ下に同じ小見出しを並べた節（名前の見出しの
 * 下に同じ問いを並べた報告）は、項目ごとに一つのひな形を埋めたもの。導入部（見出しの前）は節ではない。
 */
export const repeatedBlocksOf = (sections: readonly Outlined[]): ReadonlyMap<Sentence, Heading> => {
  const headed = (section: Outlined): string => (section.depth >= 1 && FIELD_HEADING.test(section.heading) ? headingKey(section.heading) : "");
  const outlined = (section: Outlined, index: number): string => {
    const outline = section.depth >= 1 ? outlineOf(sections, index) : "";
    return outline === "" ? "" : `${String(section.depth)}\n${outline}`;
  };
  const owners = new Map<Sentence, Heading>();
  [...groupsOf(sections, headed), ...groupsOf(sections, outlined)]
    .flat()
    .forEach((section) => section.sentences.forEach((sentence) => owners.set(sentence, section)));
  return owners;
};

/** 番号か印の付いた見出しが開く節点の種類（2.5.3.  Contact、## Contact）。 */
const HEADED_KINDS: ReadonlySet<string> = new Set(["section", "chapter", "article"]);
/** 項目の名前を引く、見出しの行の後ろの頭の文の数。 */
const NAMING_SENTENCES = 2;

const quotesName = (name: string, text: string): boolean => [`"${name}"`, `“${name}”`].some((quoted) => text.includes(quoted));

/** 見出しの付いた節点の見出しと、その範囲の文。 */
const entryOf = (node: StructureNode, sentences: readonly Sentence[]): Heading => ({
  heading: String(node.attrs["heading"] ?? "").trim(),
  sentences: sentences.filter((sentence) => node.span.start <= sentence.span.start && sentence.span.start < node.span.end),
});

/** 節の見出しの行の後ろの頭の文が、その見出しを引用符で引くか。 */
const namesItself = (node: StructureNode, sentences: readonly Sentence[], source: string): boolean => {
  const entry = entryOf(node, sentences);
  const lineEnd = source.indexOf("\n", node.span.start);
  const body = entry.sentences.filter((sentence) => lineEnd !== -1 && sentence.span.start > lineEnd);
  return entry.heading !== "" && body.slice(0, NAMING_SENTENCES).some((sentence) => quotesName(entry.heading, sentence.text));
};

/**
 * 並んだ節のうち、頭の文で自分の見出しを引用符で引く節（2.5.3.  Contact / The "Contact" field indicates …）の文と、その節。
 * 仕様書は節ごとに名前のある項目を一つ定め、項目ごとに同じひな形を埋める（If this field indicates …）。読み手は項目を一つずつ引く。
 */
export const namedEntriesOf = (tree: StructureNode | undefined, sentences: readonly Sentence[], source: string): ReadonlyMap<Sentence, Heading> => {
  const owners = new Map<Sentence, Heading>();
  (tree === undefined ? [] : inDocumentOrder(tree)).forEach((parent) => {
    const named = parent.children
      .filter((child) => HEADED_KINDS.has(child.kind) && namesItself(child, sentences, source))
      .map((child) => entryOf(child, sentences));
    if (named.length >= MIN_SIBLINGS) named.forEach((entry) => entry.sentences.forEach((sentence) => owners.set(sentence, entry)));
  });
  return owners;
};

/**
 * ひな形の節（番号を振った例、同じ形を繰り返す節）がそれぞれ一度か二度ずつ持つ語句。例ごとに同じ結び（The digital link requirement
 * starts from …）を置き、報告ごとに同じ書き出し（The mission of … is the creation and maintenance of software related to …）で欄を
 * 埋めるのはひな形で、書き手の言い直しではない。一つの節で何度も繰り返す語句は数え、並びの外の出現が上限を超えれば数える。
 */
export const carriedBySiblings = (sentences: readonly Sentence[], owners: ReadonlyMap<Sentence, Heading>, limit: number): boolean => {
  const sections = sentences.flatMap((sentence) => {
    const owner = owners.get(sentence);
    return owner === undefined ? [] : [owner];
  });
  const counts = new Map<Heading, number>();
  sections.forEach((section) => counts.set(section, (counts.get(section) ?? 0) + 1));
  const outside = sentences.length - sections.length;
  return outside <= limit && counts.size >= MIN_SIBLINGS && [...counts.values()].every((count) => count <= PER_SECTION);
};
