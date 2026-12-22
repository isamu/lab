// table-row-overflow: the one body row of a table that stops short of the header's columns, while every other row writes
// them all (an empty one as "| |"). GFM shows the missing cells as empty, so nothing is lost, but the table's own rows show
// the cell was dropped by accident. Pure.

/** Other rows, all full, needed before one short row stands out. */
const MIN_FULL_ROWS = 2;
/** A row of one cell is a line run into the table (table-absorbed-line), not a short row. */
const MIN_CELLS = 2;

/** The index of the lone short row, given each body row's cell count and the header's; undefined when there is none. */
export const loneShortRow = (cells: readonly number[], columns: number): number | undefined => {
  const short = cells.flatMap((count, at) => (count < columns ? [at] : []));
  const full = cells.filter((count) => count === columns).length;
  const at = short[0];
  if (short.length !== 1 || at === undefined || full !== cells.length - 1 || full < MIN_FULL_ROWS) return undefined;
  return (cells[at] ?? 0) >= MIN_CELLS ? at : undefined;
};
