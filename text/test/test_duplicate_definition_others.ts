import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { namedRuleRun } from "./rule-run.ts";
import { quotedProvisionReader } from "../packages/chaff/src/structure/quoted-provision.ts";
import type { StructureNode } from "../packages/chaff/src/plugin.ts";

// duplicate-definition and the definitions that are not a second definition of the document's own word. The statute lines are
// 個人情報の保護に関する法律 第二条 and 第十六条 (laws are public domain); the rest is self-written.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (...rows: string[]): readonly string[] => namedRuleRun("duplicate-definition", `${rows.join("\n\n")}\n`, ja).findings;

describe("two instruments on one page, each with its articles from 第１条", () => {
  const TERMS = [
    "## みどり窓口の利用規約",
    "第１条 この規約において「利用者」とは、アプリに登録した方をいいます。",
    "第２条 利用者は、登録を取り消すことができます。",
  ];
  const POLICY = ["第１条 この方針は、情報の扱いを定めます。", "第２条 この方針において「利用者」とは、アプリを使う方をいいます。"];

  it("define their own terms", () => {
    assert.deepEqual(findingsOf("# 決まり", ...TERMS, "## みどり窓口の個人情報保護方針", ...POLICY), []);
  });

  it("still each define a term once", () => {
    const twice = [...POLICY, "第３条 この方針において「利用者」とは、登録した方をいいます。"];
    assert.equal(findingsOf("# 決まり", ...TERMS, "## みどり窓口の個人情報保護方針", ...twice).length, 1);
  });

  it("are one instrument where the second part is its 附則, or has no 第１条 of its own", () => {
    assert.equal(findingsOf("# 決まり", ...TERMS, "## 附　則", ...POLICY).length, 1);
    assert.equal(findingsOf("# 決まり", ...TERMS, "## 雑則", "第３条 この規約において「利用者」とは、アプリを使う方をいいます。").length, 1);
  });

  it("are not read from bare numbers, which restart in the sections of one document", () => {
    const section = (heading: string): string[] => [`## ${heading}`, "### 1. 言葉", "「利用者」とは、アプリに登録した方をいいます。"];
    assert.equal(findingsOf("# 手引き", ...section("申込み"), ...section("解約")).length, 1);
  });
});

describe("a law's text set out under its address", () => {
  const QUOTED = "- ２　この法律において「個人識別符号」とは、次の各号のいずれかに該当する文字、番号、記号その他の符号のうち、政令で定めるものをいう。";
  const ITEM = "- （1）　特定の個人の身体の一部の特徴を電子計算機の用に供するために変換した符号";
  const OWN = "「個人識別符号」とは、その情報だけで特定の個人を識別できる符号をいいます。";

  it("is the law's definition, not the guideline's", () => {
    assert.deepEqual(findingsOf("# 手引き", "法第2条（第2項）", QUOTED, ITEM, OWN), []);
    assert.deepEqual(findingsOf("# 手引き", OWN, "（参考）", "法第2条（第2項）", QUOTED), []);
  });

  it("leaves the guideline's own two definitions reported", () => {
    assert.equal(findingsOf("# 手引き", "法第2条（第2項）", QUOTED, OWN, "「個人識別符号」とは、番号や記号をいいます。").length, 1);
  });

  it("reads the address from the line's first reference when the paragraph in brackets is read as one too", () => {
    const source = ["法第2条（第2項）", "", QUOTED].join("\n");
    const reference = (start: number, end: number): StructureNode => ({
      kind: "reference",
      address: "",
      attrs: {},
      children: [],
      line: 1,
      span: { start, end },
    });
    const isQuoted = quotedProvisionReader([reference(1, 4), reference(5, 8)], source, []);
    assert.equal(isQuoted(source.indexOf("「個人識別符号」")), true);
  });

  it("needs the address alone on its line, and another law's", () => {
    assert.equal(findingsOf("# 手引き", "法第2条（第2項）に基づき、次のとおり定めます。", QUOTED, OWN).length, 1);
    assert.equal(findingsOf("# 手引き", "本規則第2条", QUOTED, OWN).length, 1);
  });
});

describe("a term that only takes up the word before it", () => {
  it("stands for a different thing in each place", () => {
    const pair = (word: string, gloss: string): string => `「${word}」とは、${gloss}をいい、「これに付随する活動」とは、${gloss}を助ける活動をいいます。`;
    assert.deepEqual(findingsOf(pair("広報活動", "催しを知らせること"), pair("研修活動", "職員を育てること")), []);
  });

  it("is not a name that starts with この", () => {
    assert.equal(findingsOf("「このアプリ」とは、みどりアプリをいいます。", "「このアプリ」とは、あおアプリをいいます。").length, 1);
  });
});
