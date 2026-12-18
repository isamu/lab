import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { isJoinedCells, isNumberedReference } from "../packages/chaff/src/detectors/kanji-run-source.ts";
import { fillsFormEntry, fillsQuotedTitle, opensByline, restOfLine } from "../packages/chaff/src/detectors/kanji-name-line.ts";
import { namedRuleRun } from "./rule-run.ts";

// max-kanji-continuous: what shows a long run to be a name or the work of a converter. The bodies, posts and laws named are real public
// names; every sentence is self-written.

before(async () => {
  await ja.prepare?.({ pos: true });
});

const findingsOf = (source: string): readonly string[] => namedRuleRun("max-kanji-continuous", `${source}\n`, ja, "a.md", "business/report").findings;
const COMPOUND = "新規顧客獲得施策検討";

describe("an official name closed by a word of law", () => {
  it("is not counted: a federation, a special account, a post, a partnership, a union, a graduate programme", () => {
    const names = [
      "国民健康保険団体連合会",
      "後期高齢者医療広域連合",
      "東日本大震災復興特別会計",
      "国際防災協力推進担当大臣",
      "新規上場株式投資事業有限責任組合",
    ];
    names.forEach((name) => assert.deepEqual(findingsOf(`この通知は、${name}が出しました。`), [], name));
    assert.deepEqual(findingsOf("全日本建設交運一般労働組合と話し合いました。"), []);
    assert.deepEqual(findingsOf("ミドリ大学 地域共生社会設計科学専攻"), []);
    assert.deepEqual(findingsOf("東京都江東区高橋営業所の跡地に建てました。"), []);
  });

  it("is a company's name with a numeral in it, and not a count of companies", () => {
    assert.deepEqual(findingsOf("安徽三聯京三智能科技有限公司は、清算を終えました。"), []);
    assert.equal(findingsOf("第三東京販売促進企画株式会社案を出しました。").length, 1);
  });

  it("leaves the writer's own compounds, and a name with words run on after it", () => {
    assert.equal(findingsOf(`来週、${COMPOUND}会を開きます。`).length, 1);
    assert.equal(findingsOf("1981年６月仙台営業所鶴代倉庫開設。").length, 1);
  });
});

describe("words around the run that call it a name", () => {
  it("are 「との名称」, a common name after it, and the quoted title of a page", () => {
    assert.deepEqual(findingsOf("満期繰上特約付定期預金との名称になっています。"), []);
    assert.deepEqual(findingsOf("政府安全保障能力強化支援、いわゆるＯＳＡを進めます。"), []);
    assert.deepEqual(findingsOf("「外国為替証拠金取引業者一覧表示について」をご参照ください。\n\n外国為替証拠金取引業者一覧表示を開きます。"), []);
  });

  it("are the label of a budget's item, and quotes that hold kanji and figures only", () => {
    assert.deepEqual(findingsOf("一般会計　（組織）農林水産本省　（項）国産農産物消費拡大対策費　等"), []);
    assert.deepEqual(findingsOf("「最近5年間出入船舶輸出入貨物噸数価額」を調べました。"), []);
    assert.equal(findingsOf(`（注）${COMPOUND}会議案を出しました。`).length, 1);
    assert.equal(findingsOf(`「最近5年間の${COMPOUND}会議案」を出しました。`).length, 1);
  });

  it("are not a topic marked by について outside quotes, nor いわゆる before the run", () => {
    assert.equal(findingsOf(`${COMPOUND}会議案について話しました。`).length, 1);
    assert.equal(findingsOf(`いわゆる${COMPOUND}会議案を出しました。`).length, 1);
  });

  it("reads a quotation only where the run opens it and the title's words close it", () => {
    const text = "「運営方針について」と「運営方針を見直す件について」";
    assert.equal(fillsQuotedTitle(text, 1, 5, ["について"]), true);
    assert.equal(fillsQuotedTitle(text, 12, 16, ["について"]), false);
    assert.equal(fillsQuotedTitle(text, 1, 5, []), false);
  });
});

describe("the line the run is on", () => {
  it("is an addressee's line, in a list of them too", () => {
    assert.deepEqual(findingsOf("独立行政法人国立美術館理事長\n独立行政法人国立文化財機構理事長\n独立行政法人国立科学博物館長　殿"), []);
    assert.equal(restOfLine("一行目\n二行目　殿\n三行目", 4, 7), "　殿");
    assert.equal(restOfLine("前の二行目", 2, 5), undefined);
  });

  it("is a byline: an affiliation, a name and its reading", () => {
    assert.deepEqual(findingsOf("東京大学大学院情報学環：山田花子（やまだはなこ）"), []);
    assert.equal(opensByline("情報学環：山田花子（やまだはなこ）", 0, 4), true);
    assert.equal(opensByline("情報学環：山田花子（教授）", 0, 4), false);
    assert.equal(opensByline("次は情報学環：山田花子（やまだはなこ）", 2, 6), false);
  });

  it("is a form's sample, with a blank to fill in right after the run", () => {
    assert.deepEqual(findingsOf("記載例は、承継人代理人弁理士法人□□□□です。"), []);
    assert.equal(fillsFormEntry("□様"), false);
    assert.equal(fillsFormEntry("○○様"), true);
  });
});

describe("an entry of a numbered reference list", () => {
  const ENTRY = "- [51]  全国学校図書協議会．学校図書館運営改善手引解説書．2018. https://example.com/a.pdf (accessed 2024-12-06)";

  it("holds the cited work's words, in each field the splitter cuts", () => {
    assert.deepEqual(findingsOf(ENTRY), []);
    assert.equal(isNumberedReference(ENTRY), true);
  });

  it("is not a numbered item of prose, nor a link", () => {
    assert.equal(isNumberedReference("- [51]  手引を配ります．次に説明します．"), false);
    assert.equal(isNumberedReference("全国学校図書協議会．手引．https://example.com/a.pdf"), false);
    assert.equal(findingsOf(`- [1]  ${COMPOUND}会議案を配ります。`).length, 1);
  });
});

describe("a table a converter flattened into one sentence", () => {
  const TABLE = "②【株式等】種類事業年度末現在発行数（株）提出日現在発行数（株）登録認可業協会名内容普通株式8,922,7758,922,775";

  it("holds cells joined without their borders", () => {
    assert.deepEqual(findingsOf(TABLE), []);
    assert.equal(isJoinedCells(TABLE, [], 10), true);
    assert.equal(isJoinedCells("③【連結株主資本等変動計算書】前会計年度5,7572,26924,840", [], 10), true);
  });

  it("keeps the table's own title, and a sentence with numbers the writer wrote", () => {
    assert.equal(isJoinedCells("・製品別地域別区分別売上高(単位：百万円)39,0439,677", [], 10), false);
    assert.equal(isJoinedCells("売上高は39,043百万円、利益は9,677百万円です。", [], 10), false);
    assert.equal(findingsOf(`売上高は39,043百万円で、${COMPOUND}会議案を出しました。`).length, 1);
  });
});
