// Numbers that take figures, or leave the comma out, in every style: they say nothing on how the document writes its counts. Pure.

const DIGIT = "[0-9０-９]";

/** A minus or a plus standing right before a figure (−3 days off plan): a word cannot take a sign. */
const SIGN_BEFORE = /(?:^|[\s([])[-−–+±]$/u;

/** A multiplication sign before a number, and one after the number and the words it counts (4 drafts × 3 readers). */
const TIMES_BEFORE = /[×✕]\s*$/u;
const TIMES_AFTER = /^\s*(?:[\p{L}-]+\s+){0,3}×/u;

/** A rate (6 units/s): the thing counted, a slash, and a unit symbol of one or two letters. */
const RATE_AFTER = /^\s*\p{L}+\/\p{Ll}{1,2}(?![\p{L}\p{N}])/u;

/** Whether a number is written in figures by convention: a signed number, a factor, or a rate. */
export const isFigureByConvention = (before: string, after: string): boolean =>
  SIGN_BEFORE.test(before) || TIMES_BEFORE.test(before) || TIMES_AFTER.test(after) || RATE_AFTER.test(after);

const FOUR_DIGITS_GROUPED = new RegExp(`(?<![0-9０-９.,，．])${DIGIT}[,，]${DIGIT}{3}(?![0-9０-９,，])`, "u");
const FOUR_DIGITS = 4;

/**
 * Whether the plain numbers all have four digits and no number of four digits in the source is grouped: the comma starts
 * at five digits (8000 to 20,000 ft), which is one style and not two.
 */
export const groupsFromFiveDigits = (plain: readonly string[], source: string): boolean =>
  plain.every((written) => written.length === FOUR_DIGITS) && !FOUR_DIGITS_GROUPED.test(source);
