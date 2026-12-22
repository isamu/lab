import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// self-name-mismatch: a rule document that names itself (本規則) with another word than its title's (賃金規程). Self-written text.

const reported = (source: string, genre = "legal/statute"): string[] =>
  runRules(buildDocument("t.md", source, ja), loadRules(ja.id), {}, false, genre)
    .findings.filter((finding) => finding.rule === "self-name-mismatch")
    .map((finding) => `${finding.line}: ${String(finding.values["written"])} / ${String(finding.values["title"])} x${String(finding.values["count"])}`);

const doc = (...lines: string[]): string => [...lines, ""].join("\n");

before(async () => {
  await ja.prepare?.({ pos: false });
});

describe("self-name-mismatch", () => {
  it("reports a self-name whose word is not the title's, once per word at its first use", () => {
    const source = doc(
      "# 備品貸出規程",
      "",
      "第1条　本規程は、備品の貸出しについて定める。",
      "",
      "第2条　本規定は、全ての職員に適用する。",
      "",
      "第3条　本規定の貸出期間は二週間とする。",
      "",
      "附則",
      "",
      "本規則は、令和9年10月1日から施行する。",
    );
    assert.deepEqual(reported(source), ["5: 本規定 / 規程 x2", "11: 本規則 / 規程 x1"]);
  });

  it("reports nothing when every self-name has the title's word", () => {
    assert.deepEqual(reported(doc("# 備品貸出規程", "", "第1条　この規程は、備品の貸出しについて定める。", "", "本規程は、令和9年10月1日から施行する。")), []);
    assert.deepEqual(reported(doc("# 就業規則", "", "第1条　この規則は、職員の就業について定める。")), []);
  });

  it("reads the title from front matter and from a plain first line", () => {
    assert.deepEqual(reported(doc("---", "title: 備品貸出規程", "---", "", "第1条　本規則は、備品の貸出しについて定める。")), ["5: 本規則 / 規程 x1"]);
    assert.deepEqual(reported(doc("備品貸出規程", "", "第1条　この規則は、備品の貸出しについて定める。")), ["3: この規則 / 規程 x1"]);
  });

  it("reads a title with spacing inside it or a bracketed note after it", () => {
    assert.deepEqual(reported(doc("# 就 業 規 則", "", "第1条　この規程は、職員の就業について定める。")), ["3: この規程 / 規則 x1"]);
    assert.deepEqual(reported(doc("# 備品貸出規程（案）", "", "第1条　本規則は、備品の貸出しについて定める。")), ["3: 本規則 / 規程 x1"]);
  });

  it("does not run when the title names no rule document", () => {
    assert.deepEqual(reported(doc("# 備品の貸出しについて", "", "本規則は、備品の貸出しについて定める。")), []);
  });

  it("does not count another instrument, a quoted name, or a word inside a longer one", () => {
    const source = doc(
      "# 備品貸出規程",
      "",
      "第1条　この規程は、就業規則第2条に定める職員に適用する。",
      "",
      "第2条　「本規則」とは、旧備品管理規則をいう。",
      "",
      "第3条　基本規則及び相当規則の定めは、この規程に優先する。",
      "",
      "第4条　この基準を満たす者に貸し出す。",
    );
    assert.deepEqual(reported(source), []);
  });

  it("reads every top heading that ends in a rule-document word as one of the document's own names", () => {
    const source = doc("# 備品貸出規程", "", "本規程は、備品の貸出しについて定める。", "", "# 備品貸出細則", "", "本細則は、本規程の手続を定める。");
    assert.deepEqual(reported(source), []);
  });
});
