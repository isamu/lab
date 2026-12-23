import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runCli } from "./cli-run.ts";

// chaff compare: the mark over a list and the last line agree with the exit status. Every text here is written for the test.

type Case = {
  readonly locale: string;
  readonly long: string;
  readonly short: string;
  readonly dropped: string;
  readonly added: string;
  readonly clean: RegExp;
};

const CASES: readonly Case[] = [
  {
    locale: "ja_JP.UTF-8",
    long: "# 題\n\n本文は5件です。\n\n## まとめ\n\n以上です。\n",
    short: "# 題\n\n本文は5件です。\n",
    dropped: "落ちた事実 1 件",
    added: "足された事実 1 件",
    clean: /^許可した種類のほかに、落ちた事実も足された事実もありません$/mu,
  },
  {
    locale: "en_US.UTF-8",
    long: "# Title\n\nIt has 5 items.\n\n## Summary\n\nThat is all.\n",
    short: "# Title\n\nIt has 5 items.\n",
    dropped: "1 fact dropped",
    added: "1 fact added",
    clean: /^No fact dropped or added, other than of the allowed kinds$/mu,
  },
];

CASES.forEach(({ locale, long, short, dropped, added, clean }) => {
  describe(`compare: marks and verdict (${locale})`, () => {
    const files = { "long.md": long, "short.md": short, "mixed.md": short.replace("5", "6") };
    const run = async (args: readonly string[]): ReturnType<typeof runCli> => runCli(files, ["compare", ...args], locale);

    it("allowed changes alone are information, dropped or added", async () => {
      const cut = await run(["long.md", "short.md", "--allow-dropped", "heading"]);
      const grown = await run(["short.md", "long.md", "--allow-added", "heading"]);
      assert.deepEqual([cut.code, grown.code], [0, 0]);
      assert.ok(cut.out.includes(`\ni ${dropped}`), cut.out);
      assert.ok(grown.out.includes(`\ni ${added}`), grown.out);
      assert.match(cut.out, clean);
      assert.match(grown.out, clean);
    });

    it("a change that is not allowed keeps ✗ on its own list only", async () => {
      const failed = await run(["long.md", "short.md"]);
      assert.equal(failed.code, 1);
      assert.ok(failed.out.includes(`\n✗ ${dropped}`), failed.out);
      const mixed = await run(["long.md", "mixed.md", "--allow-dropped", "heading,number"]);
      assert.equal(mixed.code, 1);
      assert.match(mixed.out, /\ni .+\n[\s\S]+\n✗ /u);
    });
  });
});
