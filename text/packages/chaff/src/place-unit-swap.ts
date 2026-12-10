// name-variant: a place's name written two times or more, written once with its unit word swapped for another of the same
// kind (さくら台市水道局 once beside さくら台市水道局 twice as さくら台町水道局, あおば台地区センター and あおば台地域センター). The unit
// words and their kinds (市・町・村, 地区・地域) come from the lexicon place-unit-word. The name around the unit word must be
// the same on both sides: a head of three characters or more that holds kana (the coined part, さくら台) and ends in a
// kanji or katakana, and a tail of kanji or katakana (水道局, センター). Pure.

export type PlaceUnitWord = { readonly pattern: string; readonly group: string };

export type PlaceUnitSwap = { readonly offset: number; readonly surface: string; readonly usual: string };

/** The characters of a name before the unit word, kana included (さくら台). */
const HEAD_CHAR = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー々]/u;
/** The characters of a name after the unit word (水道局, センター). A particle (の, へ) ends it. */
const TAIL_CHAR = /[\p{Script=Katakana}\p{Script=Han}ー々]/u;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const HIRAGANA_END = /\p{Script=Hiragana}$/u;
/** A head shorter than this (ば台) does not name a place. */
const MIN_HEAD = 3;
/** How far a head or a tail is read. */
const MAX_PART = 8;

type Occurrence = { readonly offset: number; readonly head: string; readonly unit: PlaceUnitWord; readonly tail: string };

const runBefore = (text: string, end: number): string => {
  const chars = Array.from(text.slice(Math.max(0, end - MAX_PART * 2), end));
  return chars
    .slice(chars.findLastIndex((char) => !HEAD_CHAR.test(char)) + 1)
    .join("")
    .slice(-MAX_PART);
};

const runAfter = (text: string, start: number): string => {
  const chars = Array.from(text.slice(start, start + MAX_PART * 2));
  const stop = chars.findIndex((char) => !TAIL_CHAR.test(char));
  return chars
    .slice(0, stop < 0 ? chars.length : stop)
    .join("")
    .slice(0, MAX_PART);
};

/** Every unit word with the name characters around it. A longer unit word (地区) is taken before a shorter one inside it. */
const occurrencesIn = (text: string, units: readonly PlaceUnitWord[]): Occurrence[] => {
  const taken: { readonly start: number; readonly end: number }[] = [];
  return units
    .toSorted((left, right) => right.pattern.length - left.pattern.length)
    .flatMap((unit) =>
      [...text.matchAll(new RegExp(unit.pattern, "gu"))].flatMap(({ index }): Occurrence[] => {
        const end = index + unit.pattern.length;
        if (taken.some((span) => span.start < end && index < span.end)) return [];
        taken.push({ start: index, end });
        const [head, tail] = [runBefore(text, index), runAfter(text, end)];
        return tail === "" ? [] : [{ offset: index - head.length, head, unit, tail }];
      }),
    );
};

const countOf = (text: string, surface: string): number => text.split(surface).length - 1;

/** The heads to compare, longest first: the head's tails of MIN_HEAD characters or more that hold kana and do not end in a particle. */
const headsOf = (head: string): string[] =>
  [...head].map((_char, index) => head.slice(index)).filter((part) => [...part].length >= MIN_HEAD && KANA.test(part) && !HIRAGANA_END.test(part));

/**
 * Names written once whose unit word, swapped for another of its kind, gives a name written two times or more. The longest
 * head that matches is the name.
 */
export const placeUnitSwapsIn = (text: string, units: readonly PlaceUnitWord[]): PlaceUnitSwap[] =>
  occurrencesIn(text, units).flatMap((occurrence): PlaceUnitSwap[] => {
    const others = units.filter((unit) => unit.group === occurrence.unit.group && unit.pattern !== occurrence.unit.pattern);
    const found = headsOf(occurrence.head).flatMap((head) => {
      const surface = `${head}${occurrence.unit.pattern}${occurrence.tail}`;
      const usual = others.map((unit) => `${head}${unit.pattern}${occurrence.tail}`).find((name) => countOf(text, name) >= 2);
      return countOf(text, surface) === 1 && usual !== undefined ? [{ surface, usual, offset: occurrence.offset + occurrence.head.length - head.length }] : [];
    });
    return found.slice(0, 1);
  });
