import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { pieceNumbers, weightedPieces } from "../scripts/pieces.ts";

const SEEDS = Array.from({ length: 200 }, (_, index) => index + 1);
const PIECE_COUNTS = [1, 2, 3, 4, 7];
const ITEMS_MAX = 40;
const WEIGHT_MAX = 50;

/** A small deterministic generator, so a failing case can be rerun from its seed. */
const randomFrom = (seed: number): (() => number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
};

const generated = (seed: number): { items: string[]; weights: Map<string, number> } => {
  const random = randomFrom(seed);
  const items = Array.from({ length: Math.floor(random() * ITEMS_MAX) }, (_, index) => `item${index}`);
  return { items, weights: new Map(items.map((item) => [item, Math.floor(random() * WEIGHT_MAX)])) };
};

const byName = (left: string, right: string): number => left.localeCompare(right, "en");

/** Every item in exactly one piece, each piece in the items' order, and the pieces' weights apart by no more than the heaviest item. */
const assertSplit = (seed: number, count: number): void => {
  const { items, weights } = generated(seed);
  const weight = (item: string): number => weights.get(item) ?? 0;
  const pieces = weightedPieces(items, weight, count);
  const where = `seed ${seed}, ${count} pieces`;
  assert.equal(pieces.length, count, where);
  assert.deepEqual(pieces.flat().toSorted(byName), items.toSorted(byName), where);
  pieces.forEach((piece) =>
    assert.deepEqual(
      piece,
      items.filter((item) => piece.includes(item)),
      where,
    ),
  );
  const loads = pieces.map((piece) => piece.reduce((sum, item) => sum + weight(item), 0));
  assert.ok(Math.max(...loads) - Math.min(...loads) <= Math.max(0, ...items.map(weight)), `${where}: ${loads.join(", ")}`);
};

describe("weightedPieces", () => {
  it("作った一覧でも、どの項目もちょうど一つの組に入り、組の中は元の順を保ち、組の重さの差は一番重い項目一つ分を超えない", () => {
    SEEDS.forEach((seed) => PIECE_COUNTS.forEach((count) => assertSplit(seed, count)));
  });

  it("重い項目は別々の組に入り、同じ入力からはいつも同じ分け方になる", () => {
    const weights: Record<string, number> = { a: 1, b: 10, c: 1, d: 10, e: 1 };
    const weight = (item: string): number => weights[item] ?? 0;
    assert.deepEqual(weightedPieces(["a", "b", "c", "d", "e"], weight, 2), [
      ["a", "b", "e"],
      ["c", "d"],
    ]);
    assert.deepEqual(weightedPieces(["a", "b", "c", "d", "e"], weight, 2), weightedPieces(["a", "b", "c", "d", "e"], weight, 2));
  });

  it("空の一覧は空の組、項目より組が多ければ余った組は空", () => {
    assert.deepEqual(
      weightedPieces([], () => 1, 3),
      [[], [], []],
    );
    assert.deepEqual(
      weightedPieces(["a"], () => 1, 2),
      [["a"], []],
    );
  });

  it("組の数が 1 以上の整数でなければ止まる", () => {
    const one = (): number => 1;
    [0, -1, 1.5, Number.NaN].forEach((count) => assert.throws(() => weightedPieces(["a"], one, count), /cannot split/u, String(count)));
  });
});

describe("pieceNumbers", () => {
  it("<stem>_<n>.ts の n だけを小さい順に返し、名前の似たほかのファイルは数えない", () => {
    const names = ["test_x_2.ts", "test_x.ts", "test_x_10.ts", "test_x_1.ts", "test_x_y_3.ts", "test_x_4.mjs", "test_xx_5.ts", "a_test_x_6.ts", "test_x_.ts"];
    assert.deepEqual(pieceNumbers(names, "test_x"), [1, 2, 10]);
  });

  it("一つも無ければ空", () => {
    assert.deepEqual(pieceNumbers([], "test_x"), []);
  });
});
