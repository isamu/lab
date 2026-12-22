import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { profileFor } from "../packages/chaff/src/profile/for-file.ts";
import { EMPTY } from "../packages/chaff/src/config/load.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { isListedParagraph, listedArticles } from "../packages/chaff/src/structure/listed-paragraph.ts";

// 参照先が無い（日本語）: 規程が箇条書きで書いた項の下の号（「1.」「(1)」「一」）。号を持たない項の「第1項2号」は行き先が無い。
// 例文はすべて自作。

const lines = (...rows: string[]): string => rows.join("\n");

/** CLI と同じく、ジャンルの文書の種類（法令）を付けて読む。 */
const danglingTargets = (source: string, genre = "legal/statute"): string[] =>
  runRules(buildDocument("rules.md", source, ja, undefined, profileFor(EMPTY, "rules.md", source, "ja", genre)), loadRules("ja"), {}, true, genre)
    .findings.filter((finding) => finding.rule === "dangling-reference")
    .map((finding) => String(finding.values["target"]));

/** 第1項は番号の無い箇条書きだけ、第2項は番号の付いた号を持つ第2条。 */
const allowance = (reference: string): string =>
  lines(
    "# 旅費規程",
    "",
    "### 第1条　目的",
    "1. この規程は、出張の旅費を定める。",
    "",
    "### 第2条　旅費",
    "1. 旅費には、次のものがある。",
    "\t- 交通費",
    "\t- 宿泊費",
    "2. 旅費の額は、次の各号で決める。",
    "\t1. 鉄道の運賃",
    "\t\t- 普通席の額とする。",
    "\t2. 航空機の運賃",
    "\t\t1. 国内の便",
    "\t\t2. 国外の便",
    "\t3. 宿泊の料金",
    "\t4. 旅費の合計",
    `\t\t- ${reference}`,
    "3. 日帰りの出張には宿泊費を出さない。",
  );

describe("箇条書きの項の下の号を引く", () => {
  it("号の無い第1項の「第1項2号」は報告する", () => assert.deepEqual(danglingTargets(allowance("第１項2号から3号の額を足す。")), ["2.1.2"]));
  it("号のある第2項の「第2項2号」は報告しない", () => assert.deepEqual(danglingTargets(allowance("第２項2号から3号の額を足す。")), []));
  it("「第2項第3号」も同じ", () => assert.deepEqual(danglingTargets(allowance("第2項第3号の額を足す。")), []));
  it("条を書いた「第2条第2項第2号」は報告しない", () => assert.deepEqual(danglingTargets(allowance("第2条第2項第2号の額を足す。")), []));
  it("号の無い項を条から引けば報告する", () => assert.deepEqual(danglingTargets(allowance("第2条第1項第2号の額を足す。")), ["2.1.2"]));
  it("号の数を超えれば報告する", () => assert.deepEqual(danglingTargets(allowance("第2条第2項第5号の額を足す。")), ["2.2.5"]));
  it("号の無い第3項の号は報告する", () => assert.deepEqual(danglingTargets(allowance("第2条第3項第1号の額を足す。")), ["2.3.1"]));
  it("他の文書の条の号は引かない", () => assert.deepEqual(danglingTargets(allowance("就業規則第2条第1項第2号の額を足す。")), []));
});

describe("番号の無い第1項の号", () => {
  const article = (...body: string[]): string =>
    lines(
      "# 休日規程",
      "",
      "### 第1条　目的",
      "1. 目的を定める。",
      "",
      "### 第2条　休日",
      ...body,
      "",
      "### 第3条　手続",
      "1. 会社は、第2条第2号の日に通知する。",
    );
  it("「一」の号を項を書かずに引けば報告しない", () =>
    assert.deepEqual(danglingTargets(article("休日は、次のとおりとする。", "一　土曜日", "二　日曜日")), []));
  it("「1.」の号も同じ", () => assert.deepEqual(danglingTargets(article("休日は、次のとおりとする。", "1. 土曜日", "2. 日曜日")), []));
  it("号の数を超えれば報告する", () => assert.deepEqual(danglingTargets(article("休日は、次のとおりとする。", "1. 土曜日")), ["2.1.2"]));
  it("第2項から始まる並びは項で、第1項の号ではない", () =>
    assert.deepEqual(danglingTargets(article("休日は、日曜日とする。", "2. 会社は、別に休日を定める。", "\t1. 年末", "\t2. 年始")), ["2.1.2"]));
});

describe("listedArticles と isListedParagraph", () => {
  const source = lines("### 第2条", "1. 甲", "\t- 乙", "2. 丙", "\t（１）丁", "\t（２）戊", "\t\t3. 己", "3. 庚");
  const listed = (): ReturnType<typeof listedArticles> => {
    const article = { kind: "article", address: "2", attrs: {}, children: [], line: 1, span: { start: 0, end: source.length } } as const;
    return listedArticles([article], source);
  };
  it("項ごとに、同じ書き方で 1 から続く番号だけを読む", () => assert.deepEqual([...(listed().get("2")?.items.get(2) ?? [])], [1, 2]));
  it("号の無い項は号を持たない", () => assert.equal(listed().get("2")?.items.get(1)?.size ?? 0, 0));
  it("項と号を引く", () => {
    assert.equal(isListedParagraph("2.2", listed()), true);
    assert.equal(isListedParagraph("2.2.2", listed()), true);
    assert.equal(isListedParagraph("2.2.3", listed()), false);
    assert.equal(isListedParagraph("2.1.1", listed()), false);
    assert.equal(isListedParagraph("2.4", listed()), false);
  });
});

describe("条で数えない文書の相対の参照", () => {
  // 見出しに「1 目的」と番号を振った指針が引き写した法律の条文。前条・第2項はその法律の条で、指針の 1 や 2 ではない。
  const guideline = lines(
    "# 届出の指針",
    "",
    "## 1　目的",
    "",
    "この指針は、届出の手順を示す。",
    "",
    "## 2　届出",
    "",
    "法第9条",
    "",
    "- １　届出は、前条第3号の書面で行う。",
    "- ２　第2項の届出には、写しを添える。",
  );
  it("報告しない", () => assert.deepEqual(danglingTargets(guideline), []));
});

describe("木が読み落とした項と号", () => {
  // 項の番号をタブで区切り、号を「(1)」で書いた規程。木は「2」「3」の行を項に読まない。
  const tabbed = lines(
    "第1条\tこの規程は、出張の旅費を定める。",
    "第2条\tこの規程は、社員に適用する。",
    "2\t契約社員にも、第３項に該当するときは適用する。",
    "3\t前項にかかわらず、次の者には適用しない。",
    "(1)\t入社した月の者",
    "第3条\t次の各号のどれかに当たれば、旅費を返す。",
    "(1)\t出張を取りやめたとき",
    "(2)\t日程を短くしたとき",
    "2　前項１号のときは、その日のうちに届け出る。",
  );
  it("タブで区切った項と、条の行に続く号は報告しない", () => assert.deepEqual(danglingTargets(tabbed), []));
  it("無い号は報告する", () => assert.deepEqual(danglingTargets(tabbed.replace("前項１号", "前項３号")), ["3.1.3"]));
});

describe("字下げの揃わない①の号", () => {
  const ragged = lines(
    "第1条（目的）",
    "１．この規則は、社員の働き方を定める。",
    "第2条（解雇）",
    "１．社員が次の各号のどれかに当たれば解雇とする。",
    "①　長く欠勤したとき。",
    "　　　　②　指導しても改めないとき。",
    "　　　③　能力を欠くとき。",
    "④　第１号から第３号に当たり、改める見込みが無いとき。",
  );
  it("報告しない", () => assert.deepEqual(danglingTargets(ragged), []));
});

describe("字下げした「１．」の下の①の号", () => {
  const indented = lines(
    "第1条（目的）",
    "１．この規則は、社員の休暇を定める。",
    "第2条（休暇）",
    "　　１．出勤した社員には、次のとおり休暇を与える。",
    "①　入社の半年後に十日を与える。",
    "②　その後は、第３号の基準日ごとに与える。",
    "③　基準日は入社日とする。",
    "２．前項にかかわらず、短時間の社員には別に定める。",
  );
  it("報告しない", () => assert.deepEqual(danglingTargets(indented), []));
});
