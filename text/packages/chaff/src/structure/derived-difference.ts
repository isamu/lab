// derived-figure-mismatch: a difference written with the two values it is between, in one sentence ("from $50 to $70, an
// increase of $30", 「500万円から700万円へ300万円増加」), recomputed from the two values. Pure.
import { endsWithWord, type Num } from "./part-share.ts";
import {
  disagreeingDifference,
  figureAfter,
  figureStart,
  SEPARATOR,
  isComparable,
  sameUnit,
  shown,
  withEndingSuffix,
  withSuffix,
  wordLength,
  writtenOf,
  type Figure,
  type FigureSlip,
  type FigureVocabulary,
  type Marked,
  type Signed,
  uniqueSlips,
  unitOf,
} from "./derived-figure.ts";

type Reading = { readonly text: string; readonly numbers: readonly Num[]; readonly vocabulary: FigureVocabulary };
type Pair = { readonly first: Figure; readonly second: Figure; readonly start: number; readonly end: number };
type Amount = { readonly figure: Figure; readonly sign: 1 | -1 };

const patterns = (marks: readonly Marked[], position: Marked["position"]): string[] =>
  marks.filter((mark) => mark.position === position).map((mark) => mark.pattern);

const directionAt = (rest: string, directions: readonly Signed[]): { readonly length: number; readonly sign: 1 | -1 } | undefined =>
  directions
    .map((direction) => ({ length: wordLength(rest, [direction.pattern]), sign: direction.sign }))
    .filter((found) => found.length > 0)
    .toSorted((left, right) => right.length - left.length)[0];

const figureAt = (reading: Reading, at: number): Figure | undefined => figureAfter(reading.text, reading.numbers, at, reading.vocabulary);

/** "from $50 to $70": the earlier value after its mark and the later one after "to". */
const pairBefore = (reading: Reading, first: Figure): Pair | undefined => {
  const { text, vocabulary } = reading;
  if (!endsWithWord(text.slice(0, first.from), patterns(vocabulary.bases, "before"))) return undefined;
  const firstRead = withSuffix(text, first, (rest) => wordLength(rest, patterns(vocabulary.targets, "before")));
  const second = firstRead === undefined ? undefined : figureAt(reading, firstRead.end);
  if (firstRead === undefined || second === undefined) return undefined;
  const ending = withEndingSuffix(text, second, firstRead.figure.suffix);
  return { first: firstRead.figure, second: ending, start: first.from, end: ending.to };
};

/** 「500万円から700万円へ」: each value before its mark. */
const pairAfter = (reading: Reading, first: Figure): Pair | undefined => {
  const { text, vocabulary } = reading;
  const firstRead = withSuffix(text, first, (rest) => wordLength(rest, patterns(vocabulary.bases, "after")));
  const second = firstRead === undefined ? undefined : figureAt(reading, firstRead.end);
  if (firstRead === undefined || second === undefined) return undefined;
  const secondRead = withSuffix(text, second, (rest) => wordLength(rest, patterns(vocabulary.targets, "after")));
  return secondRead === undefined ? undefined : { first: firstRead.figure, second: secondRead.figure, start: first.from, end: secondRead.end };
};

/** 「300万円増加」「300万円の増加」: the amount before its direction. */
const amountThenDirection = (reading: Reading, at: number): Amount | undefined => {
  const { text, vocabulary } = reading;
  const figure = figureAt(reading, at);
  const direction = (rest: string): number => {
    const link = wordLength(rest, vocabulary.amountLinks);
    return directionAt(rest.slice(link), vocabulary.directions)?.length ?? 0;
  };
  const read = figure === undefined ? undefined : withSuffix(text, figure, direction);
  if (read === undefined) return undefined;
  const rest = text.slice(read.figure.to);
  const sign = directionAt(rest.slice(wordLength(rest, vocabulary.amountLinks)), vocabulary.directions)?.sign;
  return sign === undefined ? undefined : { figure: read.figure, sign };
};

/** "an increase of $30", "up $30": the direction, then the amount, with nothing after it that measures it from another value. */
const directionThenAmount = (reading: Reading, at: number, shared: string): Amount | undefined => {
  const { text, vocabulary } = reading;
  const articled = at + wordLength(text.slice(at), vocabulary.articles);
  const direction = directionAt(text.slice(articled), vocabulary.directions);
  if (direction === undefined) return undefined;
  const linked = articled + direction.length + wordLength(text.slice(articled + direction.length), vocabulary.amountLinks);
  const figure = figureAt(reading, linked);
  return figure === undefined ? undefined : { figure: withEndingSuffix(text, figure, shared), sign: direction.sign };
};

/** "up $30 over last year", "up $30 from …": the amount is measured from another value; checked after the number and after its unit. */
const measuredElsewhere = (reading: Reading, amount: Figure): boolean => {
  const words = [...reading.vocabulary.otherBases, ...patterns(reading.vocabulary.bases, "before")];
  return [amount.end, amount.to].some((at) => wordLength(reading.text.slice(at), words) > 0);
};

const amountAfter = (reading: Reading, pair: Pair): Amount | undefined => {
  const at = pair.end + (SEPARATOR.exec(reading.text.slice(pair.end))?.[0].length ?? 0);
  const amount = amountThenDirection(reading, at) ?? directionThenAmount(reading, at, pair.second.suffix);
  return amount === undefined || measuredElsewhere(reading, amount.figure) ? undefined : amount;
};

const slipOf = (reading: Reading, pair: Pair, amount: Amount): FigureSlip[] => {
  const { text, vocabulary } = reading;
  const figures = [pair.first, pair.second, amount.figure];
  if (!sameUnit(figures, vocabulary) || !figures.every((figure) => isComparable(text, figure, vocabulary))) return [];
  const computed = disagreeingDifference(pair.first, pair.second, amount.figure, amount.sign);
  if (computed === undefined) return [];
  const decimals = Math.max(pair.first.decimals, pair.second.decimals);
  return [
    {
      offset: amount.figure.from,
      end: amount.figure.to,
      written: writtenOf(text, amount.figure, vocabulary),
      first: writtenOf(text, pair.first, vocabulary),
      second: writtenOf(text, pair.second, vocabulary),
      computed: shown(computed, decimals, { prefix: amount.figure.prefix, suffix: unitOf(amount.figure, vocabulary) }),
    },
  ];
};

/** Every stated difference in one sentence that its two values do not give. */
export const differenceSlips = (text: string, numbers: readonly Num[], vocabulary: FigureVocabulary): FigureSlip[] => {
  const reading: Reading = { text, numbers, vocabulary };
  const slips = numbers.flatMap((num) => {
    const first = figureStart(text, num, vocabulary);
    const pair = first === undefined ? undefined : (pairBefore(reading, first) ?? pairAfter(reading, first));
    const amount = pair === undefined ? undefined : amountAfter(reading, pair);
    return pair === undefined || amount === undefined ? [] : slipOf(reading, pair, amount);
  });
  return uniqueSlips(slips);
};
