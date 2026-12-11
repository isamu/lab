import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { firedRules } from "./rule-run.ts";
import { boldWholeText } from "../packages/chaff/src/detectors/bold-heading.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// bold-heading: a heading whose whole text is set in bold ("## **重要なお知らせ**"). Every example is self-written.

const RULE = "bold-heading";

const idsFor = (source: string, adapter: LanguageAdapter, genre = "blog/tech"): string[] => firedRules(adapter, source, genre);

const withHeadings = (headings: readonly string[], body: string): string =>
  ["# 記事", "", ...headings.flatMap((heading) => [heading, "", body, ""])].join("\n");

before(async () => {
  await ja.prepare?.({ pos: true });
  await en.prepare?.({ pos: true });
});

describe("boldWholeText: the written line of a heading, set wholly in bold", () => {
  const bold = [
    "## **重要なお知らせ**",
    "### __Before you start__",
    "## ***注意***",
    "## **手順** ##",
    "## **Setup** {#setup}",
    "**概要**",
    "#   **まとめ**   ",
  ];
  bold.forEach((line) => {
    it(`reads ${JSON.stringify(line)}`, () => assert.ok(boldWholeText(line)));
  });

  const notBold = [
    "## 重要なお知らせ",
    "## **重要**なお知らせ",
    "## 手順と**注意**",
    "## **前半** と **後半**",
    "## *強調*",
    "## ****",
    "## ** 空白 **",
    "## `**code**`",
    "",
  ];
  notBold.forEach((line) => {
    it(`does not read ${JSON.stringify(line)}`, () => assert.ok(!boldWholeText(line)));
  });
});

describe("bold-heading through the rule", () => {
  it("reports Japanese headings set wholly in bold", () => {
    const source = withHeadings(["## **はじめに**", "## **手順**", "## **まとめ**"], "倉庫の在庫を毎朝数えています。");
    assert.ok(idsFor(source, ja).includes(RULE));
  });

  it("reports English headings set wholly in bold", () => {
    const source = withHeadings(["## **Getting started**", "## **Steps**", "## **Summary**"], "We count the stock every morning.");
    assert.ok(idsFor(source, en).includes(RULE));
  });

  it("leaves plain headings alone", () => {
    const source = withHeadings(["## はじめに", "## 手順", "## まとめ"], "倉庫の在庫を毎朝数えています。");
    assert.ok(!idsFor(source, ja).includes(RULE));
  });

  it("leaves a heading with one bold word in it alone", () => {
    const source = withHeadings(["## **必ず**読む手順", "## 手順と**注意**", "## **前半** と **後半**"], "倉庫の在庫を毎朝数えています。");
    assert.ok(!idsFor(source, ja).includes(RULE));
  });

  it("leaves headings in capitals alone: a contract's schedules converted from print", () => {
    const source = [
      "# Services Agreement",
      "",
      "The parties agree as follows.",
      "",
      "## **ANNEX A**",
      "",
      "List of services.",
      "",
      "## **ANNEX B**",
      "",
      "List of fees.",
      "",
    ].join("\n");
    assert.ok(!idsFor(source, en, "legal/contract").includes(RULE));
  });

  it("leaves a bold line in a code block alone", () => {
    const source = ["# 記事", "", "```markdown", "## **はじめに**", "## **手順**", "## **まとめ**", "```", "", "倉庫の在庫を毎朝数えています。", ""].join("\n");
    assert.ok(!idsFor(source, ja).includes(RULE));
  });
});
