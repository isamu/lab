import { matchAt } from "./number-pattern.ts";
import type { NumberInput } from "./number-reading.ts";
import { OPAQUE } from "./reading-text.ts";

const REACH_BEFORE = 4;
const REACH_AFTER = 24;
const HIDDEN = new RegExp(`[ \\t\\u3000]*${OPAQUE}+[ \\t\\u3000]*`, "uy");

/**
 * The unit behind a <br> that was not read as part of the amount: the days of 2 to 3<br>days after payment. The range does
 * not leave its unit out, so a hidden word that is no known unit is told too.
 */
export const unitBehindBreak = (input: NumberInput, offset: number, start: number): string => {
  const { text } = input.reading;
  const hidden = matchAt(HIDDEN, text, offset)?.[0];
  if (hidden === undefined) return "";
  // 2、3万<br>円: what the 2 counts is not sure, so nothing more is said of the 3万 either.
  const before = text.slice(Math.max(0, start - REACH_BEFORE), start).trimEnd();
  if (input.words.approximateMarks.some((entry) => before.endsWith(entry.pattern))) return OPAQUE;
  const at = offset + hidden.length;
  const behind = text.slice(at, at + REACH_AFTER);
  const found = [`1 ${behind}`, `1${behind}`].flatMap((one) => input.structure?.quantities(one).filter((quantity) => quantity.start === 0) ?? []);
  const read = found.map((quantity) => String(quantity.attrs["unit"] ?? "").normalize("NFKC")).find((unit) => unit !== "");
  const counted = input.countedUnitAt(text, at);
  return read ?? (counted === undefined ? OPAQUE : text.slice(at, counted.end));
};
