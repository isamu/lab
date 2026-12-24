import { bareUrls, type BareUrl } from "../bare-url.ts";
import { emphasisSpans, linkChrome } from "../document.ts";
import { opaqueSpans, spansOfType } from "../markdown-read.ts";
import { spanOf, type MarkdownNode } from "../markdown-node.ts";
import { maskSpans } from "../mask.ts";
import { unmaskedSoftBreaks } from "../soft-break.ts";
import { eachPreOrder } from "../tree-walk.ts";
import type { Span } from "../plugin.ts";
import { overlapsAny, spanIndex, type SpanIndex } from "./spans.ts";

/**
 * The document as the facts in prose are read from it: the same length as the source, with what is not prose
 * blanked. Code, HTML and front matter are compared as code or not at all; a link's target and a bare URL are
 * compared as URLs. Blanking them keeps the digits of a URL from being read again as numbers.
 */
export type FactText = {
  /** The source with code and URLs blanked. Offsets are the source's. */
  readonly text: string;
  /** The source with only code blanked: footnote marks are link syntax, so they are read before links are blanked. */
  readonly codeless: string;
  /** Where the blanked parts are. A fact the structure reader found there is not a fact of the prose. */
  readonly blanked: SpanIndex;
  readonly bareUrls: readonly BareUrl[];
  /** Ordered-list markers (`1.`): they number the list, they do not state a number. */
  readonly listMarkers: readonly Span[];
  /** The brackets and the target of a link: blanked, but a reader of the page sees its text run on. */
  readonly linkMarks: readonly Span[];
  /** The rest of what is blanked, which nothing is read across: code, images, bare URLs. */
  readonly opaque: SpanIndex;
  /**
   * What a reader of the rendered Markdown never sees, sorted: a line break between two wide characters (「系の\nシステム」)
   * and the marks of bold, in Markdown or in HTML. A plain-text document shows its line breaks, so it has none.
   */
  readonly unseen: readonly Span[];
};

/** Nodes whose whole span is not read as prose: a link reference definition's URL is read as a URL, an image is not text. */
const WHOLE = new Set(["definition", "image", "imageReference"]);
const LINKS = new Set(["link", "linkReference"]);

/** A tag that only changes how letters look: its text runs on for a reader, as bold does. `<br>` and `<sup>` do not. */
export const LOOK_TAG = /<\/?(?:b|strong|i|em|u|span|mark|small|font)(?:\s[^<>]*)?>/giu;

const lookTags = (root: MarkdownNode, source: string): Span[] =>
  spansOfType(root, "html").filter((span) => source.slice(span.start, span.end).replace(LOOK_TAG, "") === "");

/** `1.` or `1)` at the start of an ordered list item. */
const ORDERED_MARKER = /^\s*\d{1,9}[.)]/u;

const listMarker = (node: MarkdownNode, source: string): Span[] => {
  const span = spanOf(node);
  if (node.type !== "listItem" || span === undefined) return [];
  const marker = ORDERED_MARKER.exec(source.slice(span.start, span.end));
  return marker === null ? [] : [{ start: span.start, end: span.start + marker[0].length }];
};

type MarkdownParts = { readonly whole: Span[]; readonly chrome: Span[]; readonly linkSpans: Span[]; readonly listMarkers: Span[] };

const markdownParts = (root: MarkdownNode, source: string): MarkdownParts => {
  const parts: MarkdownParts = { whole: [], chrome: [], linkSpans: [], listMarkers: [] };
  eachPreOrder(root, (node) => {
    const span = spanOf(node);
    if (span === undefined) return;
    if (WHOLE.has(node.type)) parts.whole.push(span);
    if (LINKS.has(node.type)) {
      parts.chrome.push(...linkChrome(node));
      parts.linkSpans.push(span);
    }
    parts.listMarkers.push(...listMarker(node, source));
  });
  return parts;
};

/**
 * Line breaks are read the way the rules read them: one next to blanked code or a link's marks is kept. Bold marks are
 * read through, as a reader does not see them: 「系の\n**システム**」 joins too. The break and the marks may touch, so the
 * spans are merged.
 */
const unseenOf = (source: string, text: string, root: MarkdownNode | undefined): readonly Span[] => {
  if (root === undefined) return [];
  const emphasis = [...emphasisSpans(root, source), ...lookTags(root, source)];
  const breaks = unmaskedSoftBreaks(maskSpans(source, emphasis), maskSpans(text, emphasis));
  return spanIndex([...breaks, ...emphasis]);
};

/** root is the Markdown tree, or undefined for a plain-text document, where nothing is code and URLs are bare. */
export const factTextOf = (source: string, root: MarkdownNode | undefined): FactText => {
  const code = root === undefined ? [] : opaqueSpans(root);
  const codeless = maskSpans(source, code);
  const parts = root === undefined ? { whole: [], chrome: [], linkSpans: [], listMarkers: [] } : markdownParts(root, source);
  const insideLinks = spanIndex(parts.linkSpans);
  // An autolink's text is its URL: it is read once, as the link.
  const bare = bareUrls(codeless).filter((url) => !overlapsAny(insideLinks, url));
  const blanked = [...code, ...parts.whole, ...parts.chrome, ...bare];
  const text = maskSpans(source, blanked);
  const { listMarkers, chrome: linkMarks } = parts;
  return {
    text,
    codeless,
    blanked: spanIndex(blanked),
    bareUrls: bare,
    listMarkers,
    linkMarks,
    opaque: spanIndex([...code, ...parts.whole, ...bare]),
    unseen: unseenOf(source, text, root),
  };
};
