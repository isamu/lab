// Numbers as decimals of any length: a JavaScript number rounds an order number of seventeen digits and 1.1 × 1000000.

type Decimal = { readonly whole: string; readonly fraction: string };

const decimalOf = (digits: string): Decimal => {
  const [whole = "", fraction = ""] = digits.normalize("NFKC").replace(/,/gu, "").split(".");
  return { whole, fraction };
};

const spelled = ({ whole, fraction }: Decimal): string => {
  const significant = whole.replace(/^0+(?=\d)/u, "") || "0";
  const kept = fraction.slice(0, Array.from(fraction).findLastIndex((digit) => digit !== "0") + 1);
  return kept === "" ? significant : `${significant}.${kept}`;
};

/** Digits as they are written, times ten to a power, in one spelling: 1,200, １２００ and 1.2 with a power of 3 are all "1200". */
export const exactly = (digits: string, power = 0): string => {
  const { whole, fraction } = decimalOf(digits);
  const padded = fraction.padEnd(power, "0");
  return spelled({ whole: `${whole}${padded.slice(0, power)}`, fraction: padded.slice(power) });
};

/** Whether one decimal is no larger than another, both in the spelling of exactly. */
export const isAtMost = (left: string, right: string): boolean => {
  const [a, b] = [decimalOf(left), decimalOf(right)];
  if (a.whole.length !== b.whole.length) return a.whole.length < b.whole.length;
  return a.whole === b.whole ? a.fraction <= b.fraction : a.whole < b.whole;
};

const NEAR = 1e-9;

/** Which power of ten one number is of another: 4 for 20000 and 2. undefined for none (1.5 and 1). */
export const powerBetween = (value: number, coefficient: number): number | undefined => {
  if (value === coefficient) return 0;
  const power = Math.round(Math.log10(value / coefficient));
  return power >= 0 && Math.abs(value / coefficient / 10 ** power - 1) < NEAR ? power : undefined;
};
