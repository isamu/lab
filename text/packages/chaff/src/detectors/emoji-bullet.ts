import type { BulletList, Detector, Finding, ProseDocument, Span } from "../plugin.ts";
import { hasEmoji } from "./emoji-heading.ts";
import { isQuotedAt } from "./bold-label.ts";
import { findingAt } from "./markup-finding.ts";
import { inRelease, releaseSpansOf } from "./release-notes.ts";

/** The bullet or number of an item, a task box, and an opening `**`: what comes before the item's first word. */
const ITEM_OPENING = /^[ \t]*(?:[-*+・•]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?(?:\*\*|__)?/u;

/** The first mark of an item: one emoji with its modifiers and joins (👨‍💻, ⚠️, 1️⃣), or one character. */
const FIRST_MARK =
  /^(?:\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|\u{FE0F}|\u{200D}\p{Extended_Pictographic})*|[0-9#*]\u{FE0F}?\u{20E3}|\p{Regional_Indicator}{2}|.)/u;

/** After the emoji, a word that says what it stands for: a legend (✅ for approved, ✅ = 完了, ✅ は完了の印), not a bullet. */
const LEGEND = /^[ \t]*(?:for\b|means\b|stands\b|[=＝:：]|は)/u;

/** Whether a list item, as written, opens with an emoji in place of its bullet (- ✅ 準備が早い). */
export const opensWithEmoji = (item: string): boolean => {
  const opened = ITEM_OPENING.exec(item);
  if (opened === null) return false;
  const rest = item.slice(opened[0].length);
  const mark = FIRST_MARK.exec(rest)?.[0] ?? "";
  return hasEmoji(mark) && !LEGEND.test(rest.slice(mark.length));
};

const emojiItemsOf = (doc: ProseDocument, list: BulletList, releases: readonly Span[]): Span[] =>
  list.itemSpans.filter(
    (span) => !isQuotedAt(doc.source, span.start) && !inRelease(releases, span.start) && opensWithEmoji(doc.source.slice(span.start, span.end)),
  );

/** A count over the document, not a density: one marked item is a choice, a run of them is a template. One finding per list. */
export const emojiBullet: Detector = (doc, options): Finding[] => {
  const releases = releaseSpansOf(doc);
  const perList = doc.lists.map((list) => emojiItemsOf(doc, list, releases)).filter((items) => items.length > 0);
  const count = perList.reduce((sum, items) => sum + items.length, 0);
  if (count === 0 || count < options.limit) return [];
  return perList.flatMap((items) => (items[0] === undefined ? [] : [findingAt(doc, items[0], { count, limit: options.limit })]));
};
