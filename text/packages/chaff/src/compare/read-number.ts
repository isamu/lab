import type { Span } from "../plugin.ts";

/** A quantity as the language package read it: its value and unit. */
export type Quantity = { readonly value: number; readonly unit: string };

/** The number as compare keys it. */
export type NumberReading = {
  readonly value: string;
  readonly unit?: string | undefined;
  /** The value without what stands around it: the 2 of $2 million. */
  readonly bareValue: string;
  /** Where the digits start in the source, and where they and their magnitude end. */
  readonly start: number;
  readonly end: number;
  readonly isPutTogether?: boolean;
  readonly isUnitOverBreak?: boolean;
  /** The word that stands where a unit would, when none was read. */
  readonly nextWord?: string;
  /** What that word counts, where a word list knows it. */
  readonly counted?: string;
  /** The word behind it may be no unit of it. */
  readonly isUnsureUnit?: boolean;
  /** 人泊, where its unit was read as 人. */
  readonly longerUnit?: string | undefined;
  /** The currency of its unit, or the one named after it where the unit was not read. */
  readonly currency?: string | undefined;
};

/** 二万人, which has no digits to read again. */
export const asFound = ({ start, end }: Span, { value, unit }: Quantity): NumberReading => ({
  value: String(value),
  unit,
  bareValue: String(value),
  start,
  end,
});
