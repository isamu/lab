import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules, runRulesWith } from "../packages/chaff/src/run.ts";
import { coefficientOfVariation } from "../packages/chaff/src/detectors/structure.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

const RULES = loadRules("ja");
const EN_RULES = loadRules("en");

const idsFor = (source: string, genre = "blog/tech"): string[] =>
  runRules(buildDocument("t.md", source, ja), RULES, {}, true, genre).findings.map((finding) => finding.rule);

/** 規則の options を chaff.yaml で変えたときの段。 */
const idsWithOption = (source: string, rule: string, values: Record<string, unknown>): string[] =>
  runRulesWith(buildDocument("t.md", source, ja), RULES, {
    settings: {},
    experimental: true,
    genre: "blog/tech",
    optionLayers: [{ from: "chaff.yaml", values: { [rule]: values } }],
  }).findings.map((finding) => finding.rule);

const SENTENCE = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめも。";

describe("変動係数", () => {
  it("揃っていれば 0、ばらつくほど大きい", () => {
    assert.equal(coefficientOfVariation([10, 10, 10]), 0);
    assert.ok((coefficientOfVariation([1, 10, 100]) ?? 0) > 1);
  });

  it("2 つ未満と平均 0 では測らない", () => {
    // 1 つしか無いものを「揃っている」と言わない。
    assert.equal(coefficientOfVariation([5]), undefined);
    assert.equal(coefficientOfVariation([]), undefined);
    assert.equal(coefficientOfVariation([0, 0]), undefined);
  });
});

describe("max-paragraph-length", () => {
  // 普通の長さの文。短い文だけの段落は長さで外れるので、文の数を見る試験は長い文で書く。
  const sentence = (index: number): string =>
    `これは${String(index)}番目の文で、担当者が申請書の記載内容と添付書類の写しを一件ずつ突き合わせて確認した結果を台帳に記録します。`;
  const sentences = Array.from({ length: 7 }, (_, index) => sentence(index));

  it("invalid: 1 段落に 7 文", () => {
    assert.ok(idsFor(`# 見出し\n\n${sentences.join("")}`).includes("max-paragraph-length"));
  });

  it("valid: 割ってあれば指摘しない", () => {
    assert.ok(!idsFor(`# 見出し\n\n${sentences.join("\n\n")}`).includes("max-paragraph-length"));
  });

  it("箇条書きの項目は段落として数えない", () => {
    const list = sentences.map((text) => `- ${text}`).join("\n");
    assert.ok(!idsFor(`# 見出し\n\n${list}`).includes("max-paragraph-length"));
  });
});

describe("paragraph-length-variance", () => {
  it("invalid: 同じ長さの段落が並ぶ", () => {
    assert.ok(idsFor(`# 見出し\n\n${Array(9).fill(SENTENCE).join("\n\n")}`).includes("paragraph-length-variance"));
  });

  it("valid: 長さが揺れていれば指摘しない", () => {
    const varied = ["短い。", SENTENCE, `${SENTENCE}${SENTENCE}${SENTENCE}`, "ごく短い。", `${SENTENCE}${SENTENCE}`, SENTENCE].join("\n\n");
    assert.ok(!idsFor(`# 見出し\n\n${varied}`).includes("paragraph-length-variance"));
  });

  // 段落が少ないと、変動係数は偶然で小さく出る。人の書いた記事で、指摘は段落の少ない文書に偏っていた。
  it("valid: 段落が min_paragraphs（既定 9）より少なければ、揃っていても測らない", () => {
    const eight = `# 見出し\n\n${Array(8).fill(SENTENCE).join("\n\n")}`;
    assert.ok(!idsFor(eight).includes("paragraph-length-variance"));
    assert.ok(idsWithOption(eight, "paragraph-length-variance", { min_paragraphs: 8 }).includes("paragraph-length-variance"));
    assert.ok(
      !idsWithOption(`# 見出し\n\n${Array(9).fill(SENTENCE).join("\n\n")}`, "paragraph-length-variance", { min_paragraphs: 10 }).includes(
        "paragraph-length-variance",
      ),
    );
  });

  // 短いレビュー記事: 2 文と 4 文の段落が混じる 7 段落。変動係数は限度の少し下でも、読み手は揃いに気づかない。
  it("valid: a short review post of seven paragraphs, slightly even, is not measured", () => {
    const four = "電池は三週間ほどもちます。旅行に持って行っても困りませんでした。充電の線を忘れても平気です。それが一番ありがたい点です。";
    const two = "画面は紙に近い見え方です。夜に読んでも目が疲れません。";
    const review = [four, four, four, two, four, two, four].join("\n\n");
    assert.ok(!idsFor(`# 二年使った読書端末\n\n${review}`, "blog/essay").includes("paragraph-length-variance"));
  });
});

describe("section-length-uniformity", () => {
  it("invalid: 節の長さが揃っている", () => {
    const sections = Array.from({ length: 5 }, (_, index) => `## 節${String(index)}\n\n${SENTENCE}`).join("\n\n");
    assert.ok(idsFor(`# 表題\n\n${sections}`).includes("section-length-uniformity"));
  });

  it("valid: 節の量が違えば指摘しない", () => {
    const sections = [
      "## 一\n\n短い。",
      `## 二\n\n${SENTENCE}${SENTENCE}${SENTENCE}`,
      `## 三\n\n${SENTENCE}`,
      "## 四\n\nごく短い。",
      `## 五\n\n${SENTENCE}${SENTENCE}`,
    ].join("\n\n");
    assert.ok(!idsFor(`# 表題\n\n${sections}`).includes("section-length-uniformity"));
  });

  it("valid: 中身のある節が min_sections（既定 5）より少なければ、揃っていても測らない", () => {
    const sections = Array.from({ length: 4 }, (_, index) => `## 節${String(index)}\n\n${SENTENCE}`).join("\n\n");
    const four = `# 表題\n\n${sections}`;
    assert.ok(!idsFor(four).includes("section-length-uniformity"));
    assert.ok(idsWithOption(four, "section-length-uniformity", { min_sections: 4 }).includes("section-length-uniformity"));
  });
});

describe("rule-of-three", () => {
  it("invalid: 箇条書きが全部 3 項目", () => {
    const blocks = Array.from({ length: 4 }, (_, index) => `項目${String(index)}の説明です。\n\n- あ\n- い\n- う`).join("\n\n");
    assert.ok(idsFor(`# 見出し\n\n${blocks}`).includes("rule-of-three"));
  });

  it("valid: 数が揃っていなければ指摘しない", () => {
    const blocks = [
      "説明です。\n\n- あ\n- い",
      "説明です。\n\n- あ\n- い\n- う\n- え",
      "説明です。\n\n- あ\n- い\n- う",
      "説明です。\n\n- あ\n- い\n- う\n- え\n- お",
    ].join("\n\n");
    assert.ok(!idsFor(`# 見出し\n\n${blocks}`).includes("rule-of-three"));
  });

  it("invalid: ビジネス文書でも、箇条書きが全部 3 項目なら指摘する", () => {
    const blocks = Array.from({ length: 3 }, (_, index) => `要因${String(index)}です。\n\n- 人\n- 物\n- 金`).join("\n\n");
    assert.ok(idsFor(`# 報告\n\n${blocks}`, "business/report").includes("rule-of-three"));
  });

  it("valid: ビジネス文書で項目の数がばらばらなら指摘しない", () => {
    const blocks = ["説明です。\n\n- あ\n- い", "説明です。\n\n- あ\n- い\n- う", "説明です。\n\n- あ\n- い\n- う\n- え\n- お"].join("\n\n");
    assert.ok(!idsFor(`# 報告\n\n${blocks}`, "business/report").includes("rule-of-three"));
  });

  it("箇条書きが 3 個未満なら測らない。割合が暴れるため", () => {
    assert.ok(!idsFor("# 見出し\n\n説明です。\n\n- あ\n- い\n- う").includes("rule-of-three"));
  });
});

describe("preamble-length", () => {
  it("invalid: 中見出しまでに 3 段落", () => {
    assert.ok(idsFor("# 表題\n\n前置き一。\n\n前置き二。\n\n前置き三。\n\n## 本題\n\n中身です。", "business/report").includes("preamble-length"));
  });

  it("valid: すぐ本題に入れば指摘しない", () => {
    assert.ok(!idsFor("# 表題\n\n一言だけ。\n\n## 本題\n\n中身です。", "business/report").includes("preamble-length"));
  });

  it("中見出しが無い文書では何も言わない。全文が前置きになってしまうため", () => {
    assert.ok(!idsFor("# 表題\n\n一。\n\n二。\n\n三。\n\n四。", "business/report").includes("preamble-length"));
  });

  it("本題の見出しが上の説明の例（記載例）だけなら、見出しの前は本文", () => {
    const page = "# 表題\n\n説明一。\n\n説明二。\n\n説明三。\n\n## 記載例\n\n例の中身です。\n\n## 例2\n\n二つ目の例です。";
    assert.ok(!idsFor(page, "business/report").includes("preamble-length"));
  });

  it("例の見出しの後に本題の見出しがあれば測る", () => {
    const page = "# 表題\n\n前置き一。\n\n前置き二。\n\n前置き三。\n\n## 例\n\n例の中身です。\n\n## 本題\n\n中身です。";
    assert.ok(idsFor(page, "business/report").includes("preamble-length"));
  });

  it("English: a guidance page whose only body heading is Examples explains itself before it", () => {
    const page = [
      "# Use tables to make complex material easier to understand",
      "You can shorten and clarify complex material by using lists and tables.",
      "Tables help your audience see relationships that are often times hidden in dense text.",
      "Probably the most useful type of table is the if-then table.",
      "If-then tables are powerful tools for simplifying complicated material.",
      "## Examples",
      "### Forest management deductions",
      "We will withhold a forest management deduction if the contract is not approved.",
    ].join("\n\n");
    const english = (source: string): string[] =>
      runRules(buildDocument("t.md", source, en), EN_RULES, {}, true, "business/report").findings.map((finding) => finding.rule);
    assert.ok(!english(page).includes("preamble-length"));
    assert.ok(english(page.replace("## Examples", "## Details")).includes("preamble-length"));
  });
});
