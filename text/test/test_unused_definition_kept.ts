import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { isDefinedInQuotation, isNamedByHeading, isQuestionedWording, isRejectedWording } from "../packages/chaff/src/detectors/unused-definition-kept.ts";

// unused-definition and terms that are not unused definitions: a wording quoted as what not to write (「X」とはせずに …),
// and a term a heading names under another capitalisation. A real unused definition beside them is still reported.
// Every text is self-written.

const RULE = "unused-definition";
const findingsOf = (source: string, adapter = ja): readonly string[] => namedRuleRun(RULE, source, adapter, "a.md", "docs/manual").findings;

const MARKERS = (ja.lexicons["rejected-wording"] ?? []).map((entry) => entry.pattern);

describe("isRejectedWording", () => {
  it("a quoted wording followed by a word that rejects it", () => {
    const source = "予報文では、「雨が強い」とはせずに、量を示す。";
    assert.equal(isRejectedWording(source, source.indexOf("「"), "雨が強い", MARKERS), true);
  });

  it("a definition, a missing term, and no word list", () => {
    const source = "「雨日数」とは、日降水量が一定以上の日の数をいう。";
    assert.equal(isRejectedWording(source, 0, "雨日数", MARKERS), false);
    assert.equal(isRejectedWording(source, 0, "無い語", MARKERS), false);
    assert.equal(isRejectedWording("「雨が強い」とはせずに", 0, "雨が強い", []), false);
  });
});

const LEADS = (en.lexicons["question-wording-lead"] ?? []).map((entry) => entry.pattern);

describe("isQuestionedWording", () => {
  it("a quoted term right after a word that asks about it", () => {
    const source = "Agree on a clear definition of what “done” means.";
    assert.equal(isQuestionedWording(source, source.indexOf("“"), "done", LEADS), true);
    const plain = 'Write down how "ready" is decided.';
    assert.equal(isQuestionedWording(plain, plain.indexOf('"'), "ready", LEADS), true);
  });

  it("a definition, a lead inside a longer word, a missing term, and no word list", () => {
    const source = "“Done” means the change is merged and released.";
    assert.equal(isQuestionedWording(source, 0, "Done", LEADS), false);
    const inside = "Somewhat “done” means little here.";
    assert.equal(isQuestionedWording(inside, inside.indexOf("“"), "done", LEADS), false);
    assert.equal(isQuestionedWording(source, 0, "absent", LEADS), false);
    assert.equal(isQuestionedWording("what “done” means", 5, "done", []), false);
  });
});

describe("isNamedByHeading", () => {
  it("a heading names the term under another capitalisation", () => {
    assert.equal(isNamedByHeading("Audio content", ["### Audio Content"]), true);
  });

  it("not a heading that only contains the term inside a word, nor no heading", () => {
    assert.equal(isNamedByHeading("audio", ["### Audiovisual"]), false);
    assert.equal(isNamedByHeading("audio", []), false);
  });
});

describe("unused-definition: wordings rejected and terms a heading names", () => {
  it("a wording quoted as what not to write is not reported; an unused definition beside it is", () => {
    const source = "# 予報の言い方\n\n予報文では、「雨が強い」とはせずに、量を示す。\n\n「降水日」とは、雨の降った日をいう。\n";
    assert.deepEqual(findingsOf(source), ["「降水日」を定義していますが、本文で使っていません"]);
  });

  it("a word said not to fit (「X」とは言えない) is not reported; an unused definition beside it is", () => {
    const source = "# 時期\n\n五年前は「最近」とは言えませんが、「大昔」とも言えません。\n\n「降水日」とは、雨の降った日をいう。\n";
    assert.deepEqual(findingsOf(source), ["「降水日」を定義していますが、本文で使っていません"]);
  });

  it("a term a sentence asks about is not reported; an unused definition beside it is", () => {
    const source = "# Tickets\n\nAgree on a clear definition of what “done” means.\n\n“Backlog” means the list of work not yet started. Keep tickets short.\n";
    assert.deepEqual(findingsOf(source, en), ['"Backlog" is defined but never used']);
  });

  it("a term a heading names with other capitals is not reported", () => {
    const source = "# Meetings\n\n### Video Content\n\n“Video content” refers to slides and shared screens. Follow these rules.\n";
    assert.deepEqual(findingsOf(source, en), []);
  });
});

describe("unused-definition: a definition inside someone's quoted words", () => {
  it("the speaker's definition is not the document's", () => {
    assert.deepEqual(findingsOf("# 学ぶこと\n\n祖父は「「教養」とは、学び続ける姿勢のことだ」と言っていた。\n\n毎朝、新聞を読む。\n"), []);
    assert.deepEqual(findingsOf("# 学ぶこと\n\n祖父の口ぐせは『「教養」とは、学び続ける姿勢のことだ』だった。\n\n毎朝、新聞を読む。\n"), []);
  });

  it("the document's own definition is reported, with a quotation beside it or in what it says", () => {
    const beside = "# 学ぶこと\n\n祖父は「本を読め」と言った。「教養」とは、学び続ける姿勢のことをいう。\n\n毎朝、新聞を読む。\n";
    assert.equal(findingsOf(beside).length, 1);
    const within = "# 学ぶこと\n\n「教養」とは、「学び続ける姿勢」のことをいう。\n\n毎朝、新聞を読む。\n";
    assert.equal(findingsOf(within).length, 1);
  });

  it("emphasis inside the term's own quotation marks is not a second quotation", () => {
    const source = "# Terms\n\nWe repair a fault within thirty days (the “**Repair Window**”). Write to the desk with any question.\n";
    assert.deepEqual(findingsOf(source, en), ['"Repair Window" is defined but never used']);
  });

  it("only a quotation that closes after the term on the same line counts", () => {
    const open = "「「教養」とは、学び続ける姿勢のことだ。";
    assert.equal(isDefinedInQuotation(open, 1, "教養"), false);
    assert.equal(isDefinedInQuotation(`${open}\n」`, 1, "教養"), false);
    assert.equal(isDefinedInQuotation(`${open}」`, 1, "教養"), true);
    assert.equal(isDefinedInQuotation(open, 1, "無い語"), false);
    const english = 'She wrote “"Culture" means the will to learn” on the board.';
    assert.equal(isDefinedInQuotation(english, english.indexOf('"'), "Culture"), true);
  });
});
