import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { namedRuleRun } from "./rule-run.ts";

// dangling-reference and the references that point into another document without naming it again right there. The notice's lines
// are from 平成十八年厚生労働省告示第百七号 and the excerpt is 地方公務員法第十六条 (laws and notices, public domain); the rest is self-written.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (...rows: string[]): readonly string[] => namedRuleRun("dangling-reference", `${rows.join("\n\n")}\n`, ja).findings;

const ARTICLES = ["第一条 この告示は、平成十八年四月一日から適用する。", "第二条 旧告示は、廃止する。"];
const NAMED = "厚生労働大臣の定める評価療養、患者申出療養及び選定療養(平成十八年厚生労働省告示第四百九十五号)第二条第十五号に掲げるもの";

describe("a name the document cites another document by", () => {
  it("makes the article right after it that document's, without its number too", () => {
    assert.deepEqual(findingsOf(...ARTICLES, NAMED, "厚生労働大臣の定める評価療養、患者申出療養及び選定療養第八条第四号及び第九条第五号に掲げるもの"), []);
  });

  it("does not excuse a bare reference, nor one after a name the document never cites by its number", () => {
    assert.equal(findingsOf(...ARTICLES, NAMED, "届出は、第八条に定める方法による。").length, 1);
    assert.equal(findingsOf(...ARTICLES, "選定療養第八条第四号に掲げるもの").length, 1);
  });
});

describe("a reference joined to another document's in one sentence", () => {
  const ORDER = "療養の給付に関する費用の請求に関する命令(昭和五十一年厚生省令第三十六号)第一条の規定に基づき";

  it("is that document's", () => {
    assert.deepEqual(findingsOf(...ARTICLES, `${ORDER}電子情報処理組織の使用による請求又は附則第三条の二の規定に基づき光ディスク等を用いた請求を行う。`), []);
    assert.deepEqual(
      findingsOf(...ARTICLES, `${ORDER}請求を行っている保険薬局(同令附則第三条の四第一項、第三条の五第一項の規定に基づき請求を行うものを除く。)`),
      [],
    );
  });

  it("is still looked up in another sentence, or after this document's own article", () => {
    assert.equal(findingsOf(...ARTICLES, `${ORDER}請求を行う。費用は、第八条の規定による。`).length, 1);
    assert.equal(findingsOf(...ARTICLES, "第一条及び第八条の規定は、準用しない。").length, 1);
  });
});

describe("a chapter in a document that has none", () => {
  it("is another document's", () => {
    assert.deepEqual(findingsOf(...ARTICLES, "歯科点数表の第2章第1部に掲げる指導料に関する事項"), []);
    assert.deepEqual(
      findingsOf("# 検討会の記録", "## 議事概要", "### 主な意見", "#### 1. 趣旨", "#### 2. 改訂の方針", "用語は、5章で説明した方が分かりやすい。"),
      [],
    );
  });

  it("is looked up where the document has chapters, or numbered headings at its top", () => {
    assert.equal(findingsOf("# 手引き", "## 第1章 目的", ...ARTICLES, "## 第2章 手順", "詳しくは第5章を見てください。").length, 1);
    assert.equal(findingsOf("# 手引き", "## 1. 目的", "## 2. 手順", "詳しくは第5章を見てください。").length, 1);
    assert.equal(findingsOf("## 1. 目的", "## 2. 手順", "詳しくは第5章を見てください。").length, 1);
  });
});

describe("an excerpt under a heading that names another law's article", () => {
  const EXCERPT = "- 人事委員会又は公平委員会の委員の職にあって、第60条から第63条までに規定する罪を犯し、刑に処せられた者";
  const OWN = ["# 募集要項", "## 受験資格", "地方公務員法第16条各号に該当する方は受験できません。", "第4条 申込みは、郵送で行う。"];

  it("holds that law's articles", () => {
    assert.deepEqual(findingsOf(...OWN, "### 地方公務員法第16条（抜粋）", EXCERPT), []);
  });

  it("ends with its section", () => {
    assert.equal(findingsOf(...OWN, "### 地方公務員法第16条（抜粋）", EXCERPT, "### 申込方法", "第60条の手続きを行う。").length, 1);
    assert.equal(findingsOf(...OWN, "### 欠格事由", "第60条の手続きを行う。").length, 1);
  });
});
