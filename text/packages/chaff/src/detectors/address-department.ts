// The department code of a postal address, on its own line right above the postcode line (HW QR 3 above 81730 Lakeside,
// Freedonia). The capitals are the address's words, not an acronym to spell out. Pure.

type Span = { readonly start: number; readonly end: number };

/** Two or more short groups of capitals, then a short number: the whole line apart from its indent. */
const CODE_LINE = /^[ \t]*(?<code>[A-Z]{1,6}(?:[ \t]+[A-Z]{1,6})+[ \t]+\d{1,3})[ \t]*\r?$/u;
/** A postcode, a place and, after a comma, a country: the whole line. */
const POSTCODE_LINE = /^[ \t]*\d{4,5}[ \t]+\p{Lu}[\p{L}.' -]*,[ \t]*\p{Lu}[\p{L}.' -]*\r?$/u;

/** The department codes right above a postcode line. */
export const addressDepartmentSpans = (source: string): Span[] => {
  const lines = source.split("\n");
  const starts = lines.reduce<number[]>(
    (offsets, line) => {
      offsets.push((offsets.at(-1) ?? 0) + line.length + 1);
      return offsets;
    },
    [0],
  );
  return lines.flatMap((line, index) => {
    const code = CODE_LINE.exec(line)?.groups?.["code"];
    if (code === undefined || !POSTCODE_LINE.test(lines[index + 1] ?? "")) return [];
    const start = (starts[index] ?? 0) + line.indexOf(code);
    return [{ start, end: start + code.length }];
  });
};
