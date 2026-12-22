import type { Heading } from "../document.ts";
import { atxHeadingText, headingText } from "../heading-text.ts";
import { addressSpans } from "../address-chain.ts";
import { relativeMentions, substitutedDocuments } from "./relative-find.ts";
import { resolveRelative } from "./relative-resolve.ts";
import { resolveOwnNames } from "./own-name.ts";
import { maskSpans } from "../mask.ts";
import type { DocumentProfile, Mention, NumberedLine, NumberingContext, Span, StructureKind, StructureNode, StructurePatterns } from "../plugin.ts";
import { lineNumberAt, linesOf, type Line } from "./lines.ts";
import { universalNumber } from "./universal.ts";
import { unnumberedUnit, type OpenUnit } from "./unnumbered.ts";
import { readsOnHeading } from "./heading-leaves.ts";
import { unspacedHeadings } from "./unspaced-heading.ts";
import { onLine, wrappedLine, type WrappedLine } from "./wrapped-tail.ts";
import { foldPostOrder } from "../tree-walk.ts";
import { unlessWrappedReference } from "./wrapped-reference.ts";
import { openJoinedLabels } from "./joined-labels.ts";

/** 組み立て中の節点。できあがったら StructureNode に固める。 */
type Draft = {
  readonly kind: StructureKind;
  readonly address: string;
  readonly start: number;
  end: number;
  readonly line: number;
  readonly attrs: Readonly<Record<string, string | number>>;
  readonly children: Draft[];
  readonly ordinal?: number | undefined;
  readonly level?: number | undefined;
  readonly ordinalTo?: number | undefined;
  readonly numbering?: string | undefined;
};

/** 開いている節点。rank の大きいものほど内側。 */
type Frame = { readonly draft: Draft; readonly rank: number; readonly numbered?: NumberedLine | undefined; readonly bodyOnLine?: boolean };

/**
 * 見出しは深さ 1〜6 を rank にする。番号のまとまりは必ず見出しの内側に入るので、
 * それより大きい rank から数える。「## 第3条」の下の番号だけの項は、見出しに閉じられずに条の中へ入る。
 */
const NUMBERED_RANK = 10;

type State = {
  readonly stack: Frame[];
  /** 見出しの深さごとの通し番号。番号の無い見出しの番地 h2.1 を作る。 */
  readonly headingCounts: number[];
  /** opensDefinitionScope の行を含んだまとまり（ふつうは条）。ここに入る定義は範囲の中でだけ比べる。 */
  readonly scopedArticles: Set<Draft>;
  /** 範囲が条より広い（「In this Part—」）条と、その広いまとまり。その条の定義は、広いまとまりの中で比べる。 */
  readonly widerScopes: Map<Draft, Draft>;
  readonly profile: DocumentProfile | undefined;
  /** 見出しだけの行（文書の種類の caption）の行番号と、その言葉。すぐ次の行の条が見出しに使う。 */
  readonly captions: Map<number, string>;
  readonly plainText: boolean;
};

const draftOf = (kind: StructureKind, address: string, line: Line, attrs: Readonly<Record<string, string | number>>): Draft => ({
  kind,
  address,
  start: line.start,
  end: line.start + line.text.length,
  line: line.number,
  attrs,
  children: [],
});

const top = (state: State): Frame => {
  const frame = state.stack.at(-1);
  if (frame === undefined) throw new Error("the document frame was closed");
  return frame;
};

/** 自分と同じか内側の rank を閉じてから、親の子として開く。 */
const open = (state: State, frame: Frame): void => {
  while (state.stack.length > 1 && top(state).rank >= frame.rank) state.stack.pop();
  top(state).draft.children.push(frame.draft);
  state.stack.push(frame);
};

const nearestNumbered = (state: State): Frame | undefined => state.stack.findLast((frame) => frame.numbered !== undefined);

const nearestSection = (state: State): Frame | undefined => state.stack.findLast((frame) => frame.draft.kind === "section");

/**
 * 条番号や 4.2 はそれだけで番地になる。項・号・(a) は親の番地に続ける。親が無ければ節の中の番号とする。
 * 呼ぶ前に自分と同じか内側の rank は閉じてあるので、残っている番号付きの節点が親。
 */
const addressOf = (state: State, numbered: NumberedLine): string => {
  if (numbered.absolute) return numbered.number;
  const parent = nearestNumbered(state);
  if (parent !== undefined) return `${parent.draft.address}.${numbered.number}`;
  const section = nearestSection(state);
  return section === undefined ? numbered.number : `${section.draft.address}/${numbered.number}`;
};

/** 飛ばした深さは 0 と数える。「# A」の直後の「### C」は h1.0.1。番地に空の部品を作らない。 */
const headingAddress = (state: State, depth: number): string => {
  state.headingCounts[depth - 1] = (state.headingCounts[depth - 1] ?? 0) + 1;
  state.headingCounts.fill(0, depth);
  const counts = Array.from({ length: depth }, (_, index) => state.headingCounts[index] ?? 0);
  return `h${counts.map((count) => String(count)).join(".")}`;
};

/**
 * 見出しに書いた番号（「## 第3条」）は、見出しの深さで入れ子にする。本文の番号は見出しの内側に入る。
 * 見出しの深さを捨てると、「## 第3条」の下の「### 詳細」が条の外に出てしまう。
 */
const openNumbered = (state: State, line: Line, numbered: NumberedLine, headingDepth: number | undefined, bodyOnLine: boolean): void => {
  const attrs = { label: numbered.label, ...(numbered.heading === "" ? {} : { heading: numbered.heading }) };
  const rank = headingDepth ?? NUMBERED_RANK + numbered.depth;
  // 番地は、自分と同じか内側を閉じてから決める。閉じる前だと、同じ深さの前の条を親と取り違える。
  while (state.stack.length > 1 && top(state).rank >= rank) state.stack.pop();
  const draft = {
    ...draftOf(numbered.kind, addressOf(state, numbered), line, attrs),
    ordinal: numbered.ordinal,
    level: numbered.depth,
    ordinalTo: numbered.ordinalTo,
    numbering: numbered.numbering,
  };
  open(state, { draft, rank, numbered, bodyOnLine });
};

const openSection = (state: State, line: Line, heading: Heading): void => {
  while (state.stack.length > 1 && top(state).rank >= heading.depth) state.stack.pop();
  open(state, { draft: draftOf("section", headingAddress(state, heading.depth), line, { heading: heading.text }), rank: heading.depth });
};

/** 番地（文書の種類が決める「前二項」など）の中の数は、数量ではない。 */
const outsideAddresses = (mentions: readonly Mention[], text: string, profile: DocumentProfile | undefined): readonly Mention[] => {
  const spans = addressSpans(text, profile);
  return spans.length === 0 ? mentions : mentions.filter((mention) => !spans.some((span) => span.start <= mention.start && mention.end <= span.end));
};

/** 番地を名指しした参照（第百五十七条第一項）の一部は、相対の参照ではない。 */
const withoutAbsolute = (relative: readonly Mention[], absolute: readonly Mention[]): readonly Mention[] =>
  relative.filter((mention) => !absolute.some((other) => mention.start < other.end && other.start < mention.end));

type LeafFinder = (patterns: StructurePatterns, text: string, profile: DocumentProfile | undefined, wrapped: WrappedLine) => readonly Mention[];

const LEAVES: readonly { readonly kind: StructureKind; readonly find: LeafFinder }[] = [
  { kind: "definition", find: (patterns, text) => patterns.definitions(text) },
  {
    kind: "reference",
    find: (patterns, _text, profile, wrapped) => onLine(substitutedDocuments(patterns.references(wrapped.text), wrapped.text, profile), wrapped),
  },
  {
    kind: "reference",
    find: (patterns, text, profile) => {
      const absolute = patterns.references(text);
      return withoutAbsolute(relativeMentions(text, profile, patterns.number, absolute), absolute);
    },
  },
  { kind: "obligation", find: (patterns, text) => patterns.obligations(text) },
  { kind: "quantity", find: (patterns, text, profile) => outsideAddresses(patterns.quantities(text), text, profile) },
  { kind: "date", find: (patterns, text) => patterns.dates?.(text) ?? [] },
];

/** 行の中の定義・参照・義務・数量を、いま開いている最も内側の節点の子にする。 */
const enclosingArticle = (state: State): Draft | undefined => state.stack.findLast((frame) => frame.draft.kind === "article")?.draft;

/** 条より広い範囲（「In this Part」）なら、その深さの開いているまとまり。開いていなければ（Part の見出しの無い文書）無い。 */
const widerScope = (state: State, patterns: StructurePatterns, text: string): Draft | undefined => {
  const depth = patterns.definitionScopeDepth?.(text);
  return depth === undefined ? undefined : state.stack.findLast((frame) => frame.numbered?.depth === depth)?.draft;
};

/** 範囲を宣言した行を持つまとまり。条の中なら条、条の外（Markdown の見出しの下、Part の直下）なら開いている一番内側のもの。 */
const holderOf = (state: State): Draft => enclosingArticle(state) ?? top(state).draft;

/**
 * 定義の範囲。範囲を宣言した行（In this section— / In this Part—）を含むまとまりの定義が対象。宣言が Part なら、比べるのは
 * その Part の中（within に番地を残す）。条の外で宣言したものは、そのまとまりの中。宣言の無いところの定義は、文書全体で比べる。
 */
const scopeOf = (state: State, patterns: StructurePatterns, text: string): Readonly<Record<string, string>> => {
  const holder = holderOf(state);
  if (patterns.opensDefinitionScope?.(text) === true) {
    state.scopedArticles.add(holder);
    const wider = widerScope(state, patterns, text);
    if (wider !== undefined) state.widerScopes.set(holder, wider);
  }
  if (!state.scopedArticles.has(holder)) return {};
  const within = state.widerScopes.get(holder) ?? (holder.kind === "article" ? undefined : holder);
  return within === undefined ? { scope: "local" } : { scope: "local", within: within.address };
};

const addLeaves = (state: State, patterns: StructurePatterns, line: Line, wrapped: WrappedLine, offset: number, onHeading: boolean): void => {
  const parent = top(state).draft;
  const text = wrapped.line;
  const scope = scopeOf(state, patterns, text);
  const leaves = LEAVES.filter(({ kind }) => !onHeading || readsOnHeading(kind))
    .flatMap(({ kind, find }) =>
      find(patterns, text, state.profile, wrapped).map((mention) => ({
        kind,
        start: line.start + offset + mention.start,
        end: line.start + offset + mention.end,
        attrs: mention.attrs,
      })),
    )
    .toSorted((left, right) => left.start - right.start);
  leaves.forEach((leaf) =>
    parent.children.push({
      kind: leaf.kind,
      address: "",
      start: leaf.start,
      end: leaf.end,
      line: line.number,
      attrs: leaf.kind === "definition" ? { ...leaf.attrs, ...scope } : leaf.attrs,
      children: [],
    }),
  );
};

const extend = (state: State, end: number): void => {
  state.stack.forEach((frame) => {
    frame.draft.end = Math.max(frame.draft.end, end);
  });
};

const frozen = (draft: Draft, children: readonly StructureNode[]): StructureNode => ({
  kind: draft.kind,
  address: draft.address,
  span: { start: draft.start, end: draft.end },
  line: draft.line,
  attrs: draft.attrs,
  children,
  ...(draft.ordinal === undefined ? {} : { ordinal: draft.ordinal }),
  ...(draft.level === undefined ? {} : { level: draft.level }),
  ...(draft.ordinalTo === undefined ? {} : { ordinalTo: draft.ordinalTo }),
  ...(draft.numbering === undefined ? {} : { numbering: draft.numbering }),
});

const freeze = (root: Draft): StructureNode => foldPostOrder(root, (draft) => draft.children, frozen);

/**
 * Markdown から取った手がかり。見出しと、中を読まない範囲（コード）と、表。.txt はどれも空。
 * 表の欄の数（版の番号 3.1.0）は値で、この文書の番号ではない。表の行は番号として読まず、数量や日付は読む。
 */
export type Outline = { readonly headings: readonly Heading[]; readonly opaque: readonly Span[]; readonly tables: readonly Span[] };

export const NO_OUTLINE: Outline = { headings: [], opaque: [], tables: [] };

export type StructureInput = {
  readonly path: string;
  readonly source: string;
  readonly language: string;
  readonly outline: Outline;
  /** Markdown か、テキストか。テキストの仕様書だけの書き方（「5.  Security Considerations」）がある。 */
  readonly markdown: boolean;
  readonly profile?: DocumentProfile | undefined;
};

/** 見出しのある行を、行番号から引けるようにする。見出しごとに全行を探し直さない。 */
const headingsByLine = (lines: readonly Line[], headings: readonly Heading[]): Map<number, Heading> =>
  new Map(
    headings.flatMap((heading) => {
      const number = lineNumberAt(lines, heading.start);
      if (number === undefined) return [];
      const entry: [number, Heading] = [number, heading];
      return [entry];
    }),
  );

/**
 * 見出しの行から見出しの言葉を取る。コードを覆った後の行から取るので、見出しの中のコードも読まない。
 * ATX（行頭が #）なら印と閉じの # を外す。setext（下線で書く見出し）の末尾の # は言葉なので残す。
 */
const headingLineText = (text: string, atx: boolean): string => {
  const line = text.trim();
  if (!line.startsWith("#")) return headingText(line);
  // A heading that ends on its own line is ATX, and its hashes go even with no space after them (unspaced-heading.ts).
  return atxHeadingText(line.replace(atx ? /^#{1,6}/u : /^#{1,6}(?=[ \t]|$)/u, "").trim());
};

const captionPatterns = new WeakMap<DocumentProfile, RegExp | undefined>();

/** 文書の種類が決めた見出しだけの行なら、その言葉（最初の括弧の中、括弧が無ければ行全体）。 */
const captionOf = (profile: DocumentProfile | undefined, text: string): string | undefined => {
  if (profile === undefined) return undefined;
  if (!captionPatterns.has(profile)) captionPatterns.set(profile, profile.caption === undefined ? undefined : new RegExp(profile.caption, "u"));
  const found = captionPatterns.get(profile)?.exec(text);
  const words = (found?.[1] ?? found?.[0])?.trim();
  return words === "" ? undefined : words;
};

const openUnits = (state: State): OpenUnit[] =>
  state.stack.flatMap((frame) => (frame.numbered === undefined ? [] : [{ numbered: frame.numbered, bodyOnLine: frame.bodyOnLine === true }]));

/** 言語の番号の読み方、文書の種類の番号を書かない単位、言語を問わない通し番号の順に読む。 */
const numberedLine = (state: State, patterns: StructurePatterns, text: string, context: NumberingContext): NumberedLine | undefined =>
  patterns.numbered(text, context) ??
  unnumberedUnit(text, openUnits(state), state.profile?.unnumbered) ??
  universalNumber(patterns, text, context, state.plainText);

/** A dotted number alone: what is left of 「### 29.3 `chaff grade`」 once its code is blanked and the line trimmed. */
const NUMBER_ONLY = /^\d{1,3}(?:\.\d{1,3}){1,5}[.．]?$/u;

/**
 * A heading whose title is all inline code is numbered as written. Its rest is left empty: the code is not prose to read,
 * and the blanked line has no place for it. A heading that is only a number as written (a changelog's 「## 46.3」) stays unnumbered.
 */
const codeTitledNumber = (
  state: State,
  patterns: StructurePatterns,
  text: string,
  heading: Heading | undefined,
  context: NumberingContext,
): NumberedLine | undefined => {
  const written = heading?.text.trim() ?? "";
  if (!NUMBER_ONLY.test(text) || written === text) return undefined;
  const numbered = numberedLine(state, patterns, written, context);
  return numbered === undefined ? undefined : { ...numbered, rest: "" };
};

/** 番号の後ろが見出しでなく本文か。前の行から見出しが付く前の、行そのもので決める。 */
const carriesBody = (found: NumberedLine | undefined): boolean => found !== undefined && found.heading === "" && found.rest !== "";

/** 見出しの無い条のすぐ前の行が見出しだけの行なら、それを条の見出しにする。 */
const withCaption = (state: State, line: Line, numbered: NumberedLine | undefined): NumberedLine | undefined => {
  const caption = numbered?.kind === "article" && numbered.heading === "" ? state.captions.get(line.number - 1) : undefined;
  return numbered === undefined || caption === undefined ? numbered : { ...numbered, heading: caption };
};

const openJoined = (state: State, patterns: StructurePatterns, line: Line, first: NumberedLine | undefined, isHeading: boolean) =>
  openJoinedLabels(
    first,
    (rest) => patterns.numbered(rest, { open: state.stack.flatMap((frame) => (frame.numbered === undefined ? [] : [frame.numbered])), isHeading }),
    (inner) => openNumbered(state, line, inner, undefined, carriesBody(inner)),
  );

/** 行の周り。前の行は、前の行が見出しでなく自分が表の行でないときだけ渡す。表の行は番号として読まない。 */
type Around = { readonly next: string | undefined; readonly previous: string | undefined; readonly inTable: boolean };

const readLine = (state: State, patterns: StructurePatterns, line: Line, heading: Heading | undefined, around: Around): void => {
  const text = heading === undefined ? line.text : headingLineText(line.text, heading.end <= line.start + line.text.length);
  const openNumbers = state.stack.flatMap((frame) => (frame.numbered === undefined ? [] : [frame.numbered]));
  const context = { open: openNumbers, isHeading: heading !== undefined };
  const read = around.inTable ? undefined : (numberedLine(state, patterns, text, context) ?? codeTitledNumber(state, patterns, text, heading, context));
  const found = unlessWrappedReference(read, heading !== undefined, around.previous);
  const numbered = withCaption(state, line, found);
  const caption = numbered === undefined && heading === undefined ? captionOf(state.profile, text) : undefined;
  if (caption !== undefined) state.captions.set(line.number, caption);
  // 番号付きの見出しも見出しの通し番号を進める。進めないと、その下の「### 詳細」が前の見出しの番地を名乗る。
  if (numbered !== undefined && heading !== undefined) headingAddress(state, heading.depth);
  if (numbered !== undefined) openNumbered(state, line, numbered, heading?.depth, carriesBody(found));
  else if (heading !== undefined) openSection(state, line, heading);
  const innermost = openJoined(state, patterns, line, numbered, heading !== undefined);
  extend(state, line.start + line.text.length);
  // 番号付きの行は番号の後ろだけを読む。「第3条（支払）」の「第3条」を自分への参照として拾わない。
  const scanned = innermost === undefined ? text : innermost.rest;
  const offset = Math.max(0, line.text.lastIndexOf(scanned));
  const onHeading = heading !== undefined;
  // 番号付きの行は新しいまとまりの始まりなので、前の行の続きとして読まない。
  const previous = numbered === undefined ? around.previous : undefined;
  if (scanned !== "") addLeaves(state, patterns, line, wrappedLine(scanned, onHeading, around.next, previous), offset, onHeading);
};

/** 表の範囲に入る行の番号。表ごとに始まりと終わりの行を引くので、表の数に比例する。 */
const tableLineNumbers = (lines: readonly Line[], tables: readonly Span[]): Set<number> => {
  const numbers = new Set<number>();
  tables.forEach((table) => {
    const first = lineNumberAt(lines, table.start);
    const last = lineNumberAt(lines, table.end);
    if (first === undefined || last === undefined) return;
    Array.from({ length: last - first + 1 }, (_, index) => numbers.add(first + index));
  });
  return numbers;
};

/**
 * 文書を番地の付いた木にする。番号の書き方は言語パッケージが読み、ここは入れ子と番地だけを決める。
 * Markdown では見出しとコードの範囲を使い、.txt は行頭の番号だけで組む。
 */
export const buildTree = (input: StructureInput, patterns: StructurePatterns): StructureNode => {
  const outline = input.outline;
  // コードは同じ長さの空白で覆ってから読む。コードブロックの行は空になって飛ばされ、
  // 文中の `第99条` は参照として拾われない。位置は元の文書のまま。
  const lines = linesOf(maskSpans(input.source, outline.opaque));
  const marked = headingsByLine(lines, outline.headings);
  const headings = input.markdown ? new Map([...marked, ...unspacedHeadings(lines, marked, patterns)]) : marked;
  const attrs = { path: input.path, language: input.language, ...(input.profile === undefined ? {} : { profile: input.profile.id }) };
  const doc = draftOf("doc", "", { text: "", start: 0, number: 1 }, attrs);
  doc.end = input.source.length;
  const state: State = {
    stack: [{ draft: doc, rank: 0 }],
    headingCounts: [],
    scopedArticles: new Set(),
    widerScopes: new Map(),
    profile: input.profile,
    captions: new Map(),
    plainText: !input.markdown,
  };
  const inTable = tableLineNumbers(lines, outline.tables);
  lines.forEach((line, index) => {
    // 見出しの後ろと表の行は、段落の折り返しではない。表のすぐ後ろの行は（GFM では）表の行になるので、表の中だけ見ればよい。
    const apart = headings.has(line.number - 1) || inTable.has(line.number);
    const previous = apart ? undefined : lines[index - 1]?.text;
    const around = { next: lines[index + 1]?.text, previous, inTable: inTable.has(line.number) };
    if (line.text.trim() !== "") readLine(state, patterns, line, headings.get(line.number), around);
    // コードの行は覆って読まないが、開いている節の中身ではある。節の最後にコードブロックがあっても、範囲をそこまで伸ばす。
    else if (input.source.slice(line.start, line.start + line.text.length).trim() !== "") extend(state, line.start + line.text.length);
  });
  const tree = resolveOwnNames(freeze(doc), input.source);
  const relative = input.profile?.relative;
  return relative === undefined ? tree : resolveRelative(tree, relative.implicitFirst, relative.units);
};
