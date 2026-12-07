// The guide's screens, run in pieces. Running every screen is one of the slowest things the suite does, so each
// test/test_guide_screen_output_<n>.ts runs the screens of one piece of the pages, and CI's test parts put the pieces on different runners.
// On an ubuntu pull-request run these files are left out (scripts/test-skips.json): chaff-site.yml's screens job makes the
// same comparison (scripts/guide-screens.ts --assert) in the run that makes the site's fills.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkedScreens, differingInChildren, guidePages, type GuidePage } from "../scripts/guide-screens.ts";
import { weightedPieces } from "../scripts/pieces.ts";

/** How many test/test_guide_screen_output_<n>.ts files there are; test_guide_screen_output.ts checks they cover every page. */
export const GUIDE_SCREEN_PIECES = 3;

/** Piece `piece` (from 1) of the guide pages, balanced by how many screens of each page are run here. */
export const pagesOfPiece = (pages: readonly GuidePage[], piece: number): GuidePage[] =>
  weightedPieces(pages, (page) => checkedScreens(page).screens.length, GUIDE_SCREEN_PIECES)[piece - 1] ?? [];

/** The test of one piece: every screen of its pages is what chaff prints for that screen's documents. */
export const describeScreenPiece = (piece: number): void => {
  describe(`手引きの画面（${GUIDE_SCREEN_PIECES} つに分けた ${piece} つ目）`, () => {
    it("どの画面も、その文書に chaff をかけた出力と同じ（「…」の行は何行でも、印の行はその実行から埋める）", async () => {
      const differing = await differingInChildren(pagesOfPiece(guidePages(), piece));
      assert.deepEqual(
        differing,
        [],
        "these screens differ from chaff; yarn screens:update rewrites them to what chaff prints (read the diff), and node scripts/guide-screens.ts --check <lang>/<page>.md shows how they differ",
      );
    });
  });
};
