import type { ProseDocument } from "../plugin.ts";
import type { VariantChars } from "../name-variants.ts";
import type { CharReadings } from "../name-char-reading.ts";

export const variantCharsOf = (doc: ProseDocument): VariantChars =>
  new Map((doc.lexicons["name-variant-char"] ?? []).flatMap((entry): [string, string][] => (entry.group === undefined ? [] : [[entry.pattern, entry.group]])));

/** 解析器が読めない名前の字（汰）の読みは、語彙表 name-char-reading が組（group）に言う。 */
export const charReadingsOf = (doc: ProseDocument): CharReadings =>
  new Map((doc.lexicons["name-char-reading"] ?? []).flatMap((entry): [string, string][] => (entry.group === undefined ? [] : [[entry.pattern, entry.group]])));

/**
 * 名の中での字の読み（建太 の 建 を ケン）は、語彙表 given-name-char-reading が組（group）に言う。解析器が読めない字の読み
 * （name-char-reading）も名の中で同じに読む。
 */
export const givenCharReadingsOf = (doc: ProseDocument, chars: CharReadings): CharReadings =>
  new Map([
    ...chars,
    ...(doc.lexicons["given-name-char-reading"] ?? []).flatMap((entry): [string, string][] =>
      entry.group === undefined ? [] : [[entry.pattern, entry.group]],
    ),
  ]);
