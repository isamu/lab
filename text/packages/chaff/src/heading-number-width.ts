// 見出しの番号の字の幅（全角の「４.」と半角の「4.」）。純粋な関数だけを置く。
import { siblingGroups } from "./heading-numbering.ts";

export type NumberWidth = "half" | "full";

const HALF = /\d/u;
const FULL = /[０-９]/u;

/** 番号の印の算用数字の幅。数字が無いか、両方の幅が混ざる印（「１0.」）は undefined。 */
export const widthOfMark = (mark: string | undefined): NumberWidth | undefined => {
  if (mark === undefined) return undefined;
  const half = HALF.test(mark);
  const full = FULL.test(mark);
  if (half === full) return undefined;
  return half ? "half" : "full";
};

/** 指す見出し（一続きの最初）と、一続きの見出しの数、前の幅で書いた兄弟の位置。位置は渡した並びの添え字。 */
export type WidthIsland = { readonly at: number; readonly count: number; readonly example: number };

type Run = { readonly width: NumberWidth; readonly members: readonly number[] };

const runsOf = (members: readonly number[], widthOf: (at: number) => NumberWidth | undefined): Run[] =>
  members.reduce<Run[]>((runs, at) => {
    const width = widthOf(at);
    if (width === undefined) return runs;
    const last = runs.at(-1);
    if (last?.width === width) return [...runs.slice(0, -1), { width, members: [...last.members, at] }];
    return [...runs, { width, members: [at] }];
  }, []);

/**
 * 兄弟の見出しの番号の並びで、並びを始めた幅と前後が同じなのに、そのあいだの一続きだけ違う幅で書いた所（1. 2. 3. ４. … ９. 10.）。
 * 並びの端で幅が変わる所（１.〜９. と 10.）は、一桁を全角、二桁を半角で書く決まりもあるので言わない。
 */
export const widthIslands = (headings: readonly { readonly depth: number; readonly mark?: string }[]): WidthIsland[] =>
  siblingGroups(headings).flatMap((group) => {
    const runs = runsOf(group, (at) => widthOfMark(headings[at]?.mark));
    return runs.flatMap((run, index) => {
      const before = runs[index - 1];
      const after = runs[index + 1];
      const first = run.members[0];
      const opening = runs[0];
      if (before === undefined || after === undefined || first === undefined || opening === undefined) return [];
      if (before.width !== after.width || run.width === opening.width) return [];
      return [{ at: first, count: run.members.length, example: opening.members[0] ?? first }];
    });
  });
