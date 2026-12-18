import type { Sentence } from "../plugin.ts";

// ending-run: the items and table rows a run of alike endings goes across. Text taken from a PDF or a filing loses its line breaks,
// so the entries of a list and the rows of a table stand in one paragraph, and their endings belong to separate entries.

/** A named label in round brackets (（資金の流動性）): not a number (（2）, （イ）), which also counts the points of one argument. */
const BRACKETED = /^\s*（([^（）\n]*)）/u;
const NAME = /[\p{Script=Han}ぁ-ゖァ-ヺ]{2}/u;
/** A bullet run into the text (・原材料の価格に関するリスク …). */
const BULLET = /^\s*・\S/u;
/** A label closed by leader dots, longer than one name (2020年以前に取得したもの……). */
const LEADER_LABEL = /^[^。…‥]{1,45}[…‥]{2}/u;

const opensItem = ({ text }: Sentence): boolean => NAME.test(BRACKETED.exec(text)?.[1] ?? "") || BULLET.test(text) || LEADER_LABEL.test(text);

/** Three spaces or more from a full-width one on, between two words: the padding of a table's cells, which no sentence has. */
const PADDED_CELL = /[\p{L}\p{N}）)]\u3000[ \u3000]{2,}[\p{L}\p{N}]/u;
/** Figures each with a second figure in brackets (1,204 ［79］): the cells of a column. */
const BRACKETED_FIGURE = /\d\s*[［〔[][\d,]+[］〕\]]/gu;
/** Column heads closed by their units (平均年齢（歳）平均勤続年数（年）). */
const UNIT_HEAD = /\p{Script=Han}[（(](?:人|名|歳|年|円|千円|百万円|％|%)[）)]/gu;
const MIN_CELLS = 3;

const isTableRow = ({ text }: Sentence): boolean => {
  const cells = (pattern: RegExp): number => [...text.matchAll(pattern)].length;
  return PADDED_CELL.test(text.trim()) || cells(BRACKETED_FIGURE) >= MIN_CELLS || cells(UNIT_HEAD) >= MIN_CELLS;
};

/** A numbered note (２．…): a digit and a full stop at the head. */
const NUMBERED_NOTE = /^\s*[0-9０-９]{1,2}[.．]\s*(?![0-9０-９])/u;

/**
 * The run cut where a new item opens and where a table's row stands. Nothing is left of a run whose every sentence is a
 * numbered note of its own.
 */
export const proseStretches = (run: readonly Sentence[]): Sentence[][] => {
  if (run.every(({ text }) => NUMBERED_NOTE.test(text))) return [];
  return run
    .reduce<Sentence[][]>(
      (stretches, sentence) => {
        if (isTableRow(sentence)) return [...stretches, []];
        if (opensItem(sentence)) return [...stretches, [sentence]];
        return [...stretches.slice(0, -1), [...(stretches.at(-1) ?? []), sentence]];
      },
      [[]],
    )
    .filter((stretch) => stretch.length > 0);
};
