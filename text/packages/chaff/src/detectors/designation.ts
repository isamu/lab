// Capitals that are part of a designation cited by number, not an acronym the writer could spell out: the joint
// designation of a standard (ISO/IEC 42001, ISO/IEC 250xx), the series after an instrument's numbers (2008/977/JHA), the
// part after a numbered directive (GSA 9820.1 HRM), and the letters before a number in three groups or more (SOP 60 03 7).
// Capitals before a number grouped in thousands are left out: EP 63,879 reads like USD 1,000,000 or MAU 12,500.
// Pure.

type Span = { readonly start: number; readonly end: number };

const EDGE_BEFORE = String.raw`(?<![A-Za-z0-9_&./-])`;
const EDGE_AFTER = String.raw`(?![A-Za-z0-9_&])`;
const CAPITALS = String.raw`[A-Z]{2,6}`;

const DESIGNATIONS: readonly RegExp[] = [
  // Acronyms joined by slashes before a number of three digits or more: a standard two bodies publish together.
  new RegExp(String.raw`${EDGE_BEFORE}${CAPITALS}(?:/${CAPITALS})+(?=[ \t]?\d{3})`, "gu"),
  // The series after two numbers joined by slashes: an instrument's year, number and series.
  new RegExp(String.raw`(?<=(?<![0-9/])\d{1,4}/\d{1,4}/)${CAPITALS}${EDGE_AFTER}`, "gu"),
  // Capitals after a dotted number that follows capitals: the part of a directive's number (GSA 9820.1 HRM).
  new RegExp(String.raw`(?<=${EDGE_BEFORE}${CAPITALS}[ \t]\d+(?:\.\d+)+[ \t])${CAPITALS}${EDGE_AFTER}`, "gu"),
  // Capitals before a number in three groups or more (SOP 60 03 7).
  new RegExp(String.raw`${EDGE_BEFORE}${CAPITALS}(?=(?:[ \t]\d{1,4}){3,}(?![A-Za-z0-9]))`, "gu"),
];

/** The spans of the capitals in the text that belong to a designation. */
export const designationSpans = (text: string): Span[] =>
  DESIGNATIONS.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length })));
