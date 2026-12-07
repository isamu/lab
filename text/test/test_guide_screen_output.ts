import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { UNCHECKED, UNCHECKED_ON_WINDOWS, guidePages, pageName, readGuidePage } from "../scripts/guide-screens.ts";
import { pieceNumbers } from "../scripts/pieces.ts";
import { GUIDE_SCREEN_PIECES, pagesOfPiece } from "./guide-screen-pieces.ts";

// 手引きの画面は、その画面の文書に chaff を実際にかけた出力と同じでなければならない。古い画面は、読み手に今の chaff と
// 違うものを見せる。画面の文書は、ページの file= の塊と site/src/screens/<言語>/<ページ>/ に置く。
// かけられない画面は、理由を付けて scripts/guide-screens.ts の UNCHECKED に挙げる。
// 画面をかけて比べるのは test_guide_screen_output_<n>.ts（ページを分けた一つずつ）。

/** The commands listed for a page that the page does not show. */
const notOnPage = (page: string, commands: readonly string[]): string[] => {
  const [language = "", file = ""] = page.split("/");
  const shown = new Set(readGuidePage({ language, file }).screens.map((screen) => screen.command));
  return commands.filter((command) => !shown.has(command)).map((command) => `${page}: ${command}`);
};

describe("手引きの画面", () => {
  it("分けた組を合わせると、どのページもちょうど一度入る", () => {
    const pages = guidePages();
    const pieces = Array.from({ length: GUIDE_SCREEN_PIECES }, (_, index) => pagesOfPiece(pages, index + 1).map(pageName));
    const byName = (left: string, right: string): number => left.localeCompare(right, "en");
    assert.deepEqual(pieces.flat().toSorted(byName), pages.map(pageName).toSorted(byName));
  });

  it("組ごとに試験のファイルが一つある（test_guide_screen_output_<n>.ts）", () => {
    const pieces = Array.from({ length: GUIDE_SCREEN_PIECES }, (_, index) => index + 1);
    assert.deepEqual(pieceNumbers(readdirSync(import.meta.dirname), "test_guide_screen_output"), pieces);
  });

  it("かけない画面の一覧は、どれもページにある", () => {
    assert.deepEqual(
      [...Object.entries(UNCHECKED), ...Object.entries(UNCHECKED_ON_WINDOWS)].flatMap(([page, commands]) => notOnPage(page, Object.keys(commands))),
      [],
    );
  });
});
