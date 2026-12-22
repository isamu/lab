import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { emptyLeadIns } from "../packages/chaff/src/detectors/empty-lead-in.ts";
import type { MarkupHeading } from "../packages/chaff/src/plugin.ts";

// 中身の無い節（empty-section）: コロンで終わる前置きの後ろに、続きが無いまま次の見出しが来る所。例文はすべて自作。

const findingsOf = (source: string, adapter = en): readonly string[] => namedRuleRun("empty-section", source, adapter, "a.md").findings;

const documentOf = (lines: readonly string[]): { readonly source: string; readonly headings: MarkupHeading[] } => {
  const source = lines.join("\n");
  const headings = lines.flatMap((line, index) => {
    const marks = /^(#+) /u.exec(line)?.[1];
    const start = lines.slice(0, index).join("\n").length + (index === 0 ? 0 : 1);
    return marks === undefined ? [] : [{ depth: marks.length, text: line.slice(marks.length + 1), start, end: start + line.length }];
  });
  return { source, headings };
};

const UNFINISHING: ReadonlySet<string> = new Set(["are", "of", "the", "that"]);

const leadInsOf = (lines: readonly string[]): string[] => {
  const { source, headings } = documentOf(lines);
  return emptyLeadIns(source, headings, UNFINISHING).map((span) => source.slice(span.start, span.end));
};

describe("empty-section: a lead-in with nothing after it", () => {
  it("reports a sentence ending in a colon that the next heading of the same depth cuts off", () => {
    assert.deepEqual(findingsOf("# Shipping\n\n## 1 Check the rules\n\nThe steps differ if you are:\n\n## 2 Pack the goods\n\nUse a strong box.\n"), [
      'The lead-in "The steps differ if you are:" ends with a colon, but nothing follows it before the next heading',
    ]);
    assert.deepEqual(leadInsOf(["# A", "", "Bring one of the:"]), ["Bring one of the:"]);
    assert.deepEqual(leadInsOf(["## A", "", "Read this first.", "", "Then pick one of:", "", "# B", "", "Text."]), ["Then pick one of:"]);
  });

  it("leaves a lead-in followed by its list, table, code or deeper headings alone", () => {
    assert.deepEqual(leadInsOf(["## A", "", "Bring one of the:", "", "- pens", "", "## B", "", "Text."]), []);
    assert.deepEqual(leadInsOf(["## A", "", "Bring one of the:", "", "| a | b |", "|---|---|", "| 1 | 2 |", "", "## B"]), []);
    assert.deepEqual(leadInsOf(["## A", "", "Run this:", "", "```", "make one of the:", "```", "", "## B"]), []);
    assert.deepEqual(leadInsOf(["## A", "", "Run this:", "", "    make one of the:", "", "## B"]), []);
    assert.deepEqual(leadInsOf(["## A", "", "The steps differ if you are:", "", "### When you sell online", "", "Text.", "", "## B"]), []);
    assert.deepEqual(leadInsOf(["## A", "", "- an item that is one of the:", "", "## B"]), []);
    assert.deepEqual(leadInsOf(["## A", "", "> a quoted one of the:", "", "## B"]), []);
    assert.deepEqual(leadInsOf(["## A", "", "1. a step that is one of the:", "", "## B"]), []);
  });

  it("leaves a lead-in that ends complete alone: it may introduce the next sections", () => {
    assert.deepEqual(leadInsOf(["## A", "", "More on each part follows:", "", "## Part one", "", "Text."]), []);
    assert.deepEqual(leadInsOf(["## A", "", "The fields are shown below:", "", "## B"]), []);
  });

  it("leaves a lead-in alone when the next heading opens a quotation: the quoted sections are what it introduces", () => {
    assert.deepEqual(leadInsOf(["#### Notes", "", "The act of 1990 provided that:", "", '#### "SEC. 1. SHORT TITLE.', "", "Text."]), []);
    assert.deepEqual(leadInsOf(["#### Notes", "", "The act of 1990 provided that:", "", "#### “SEC. 1. SHORT TITLE.", "", "Text."]), []);
    assert.deepEqual(leadInsOf(["#### Notes", "", "The act of 1990 provided that:", "", "#### SEC. 1. SHORT TITLE.", "", "Text."]), [
      "The act of 1990 provided that:",
    ]);
    assert.deepEqual(findingsOf("# 発送\n\n## 1. 確認\n\n次の場合は手順が違います：\n\n## 2. 梱包\n\n丈夫な箱を使います。\n", ja), []);
  });

  it("leaves a sentence that ends otherwise, text before the first heading, and an empty document alone", () => {
    assert.deepEqual(leadInsOf(["## A", "", "The steps are below.", "", "## B"]), []);
    assert.deepEqual(leadInsOf(["Read the following:", "", "## A", "", "Text."]), []);
    assert.deepEqual(leadInsOf([]), []);
  });
});
