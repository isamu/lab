import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { bracketProblems, visibleHeading, withRunOnRestored } from "../packages/chaff/src/detectors/unbalanced-bracket.ts";
import { isLabelClose, isLabelInAside } from "../packages/chaff/src/detectors/bracket-label.ts";
import { isInchMark } from "../packages/chaff/src/detectors/inch-mark.ts";
import { isEmoticonMouth } from "../packages/chaff/src/detectors/emoticon.ts";

// 括弧の組（unbalanced-bracket）。例文はすべて自作。

const RULE = "unbalanced-bracket";

const findingsOf = (source: string, adapter = ja, path = "a.md"): readonly string[] => namedRuleRun(RULE, source, adapter, path).findings;

describe("unbalanced-bracket: 括弧が組になっていない", () => {
  it("閉じていない開き", () => {
    assert.deepEqual(findingsOf("資料（別紙を参照してください。\n"), ["「（」が閉じていません"]);
  });

  it("開きの無い閉じ", () => {
    assert.deepEqual(findingsOf("会議の「議題」について」話します。\n"), ["「」」に対応する開きがありません"]);
  });

  it("全角の開きを半角で閉じた", () => {
    assert.deepEqual(findingsOf("国際機関（FAO)が定めました。\n"), ["「（」を「)」で閉じています（全角と半角が違います）"]);
  });

  it("英語の文書は英語で言う", () => {
    assert.deepEqual(findingsOf("The plan (see below is ready.\n\nThe list is final.\n", en), ['"(" is never closed']);
    assert.deepEqual(findingsOf('It was “schema aware” and "fast” too.\n', en), ['"”" closes nothing that was opened']);
  });

  it("入れ子の順が崩れたら、内側の開きを閉じていない", () => {
    assert.deepEqual(
      bracketProblems("「（あ」").map((problem) => `${problem.kind}:${problem.mark}`),
      ["unclosed:（"],
    );
  });

  it("引用の閉じのすぐ前の開きは、括弧の字を引いたもの（読替えの「取締役（」とあるのは）", () => {
    assert.deepEqual(findingsOf("同条第二項中「取締役（」とあるのは「清算人（」と読み替えるものとする。\n"), []);
    assert.deepEqual(findingsOf("同項中「掲げる情報（」とあるのは、「掲げる情報（条例で定めるものを除く。）又は」と読み替える。\n"), []);
  });

  it("引用の中で、閉じの前に字を残した開きは閉じていない", () => {
    assert.deepEqual(findingsOf("同条中「取締役（監査役」とあるのは「清算人」と読み替える。\n"), ["「（」が閉じていません"]);
    assert.deepEqual(findingsOf("資料（」を参照してください。\n"), ["「（」が閉じていません", "「」」に対応する開きがありません"]);
  });

  it("箇条の番号の印（1)、a)、事例）、数の後ろの閉じ）は開きを持たない", () => {
    assert.deepEqual(findingsOf("1) 最初に確認します。\n\n事例）窓口で受け付けます。上記事例2）の場合も同じです。\n"), []);
    assert.deepEqual(findingsOf("Evidence for areas a) to d) is required.\n", en), []);
  });

  it("括弧の中の、行の頭でも使う番号の印（「以下、事例3）まで同じ。）」）は、外の括弧と組にしない", () => {
    assert.deepEqual(findingsOf("- 事例1）書類（申込書を含む。以下、事例3）まで同じ。）を紛失した場合\n"), []);
    assert.deepEqual(findingsOf("事例1）窓口で受け付ける。\n\n事例2）書類（申込書を含む。以下、事例3）まで同じ。）を送る。\n"), []);
    assert.deepEqual(findingsOf("- A1) Mail the form (see the notes; A3) and more) today.\n", en), []);
  });

  it("行の頭で使わない印、句読点の後ろでない印、閉じが足りない印は、その閉じで括弧を閉じる", () => {
    assert.deepEqual(findingsOf("資料（例：1、2、3）を配ります。\n"), []);
    assert.deepEqual(findingsOf("袋に入れる（この際、薬剤※（濃度約1,000 ppm）や水（量 2）を入れる。）\n"), []);
    assert.deepEqual(findingsOf("資料（項目 1）を確認した）場合\n"), ["「）」に対応する開きがありません"]);
    assert.deepEqual(findingsOf("書類（以下、事例3）まで同じ。）を送る。\n"), ["「）」に対応する開きがありません"]);
    assert.deepEqual(findingsOf("Check the actions (e.g. phishing, etc) taken by the actor)?\n", en), ['")" closes nothing that was opened']);
    assert.deepEqual(findingsOf("The result (case 2) is final) now.\n", en), ['")" closes nothing that was opened']);
  });

  it("括弧の中の印があっても、本当に足りない括弧は指す", () => {
    const label = "- 事例1）受け付ける。\n";
    assert.deepEqual(findingsOf(`${label}書類（申込書を含む。以下、事例3）まで同じ。）を紛失した）場合\n`), ["「）」に対応する開きがありません"]);
    assert.deepEqual(findingsOf(`${label}書類申込書を含む。以下、事例3）まで同じ。）を紛失した場合\n`), ["「）」に対応する開きがありません"]);
    assert.deepEqual(findingsOf(`${label}「「書類（以下、事例3）まで同じ。）」を見る。\n`), ["「「」が閉じていません"]);
  });

  it("印として読むのは丸括弧だけ", () => {
    assert.deepEqual(findingsOf("「a」」\n").length, 1);
    assert.deepEqual(findingsOf("See item a] here.\n", en), ['"]" closes nothing that was opened']);
  });

  it("続きとして読むのは引用符だけ。丸括弧は次の段落の頭で開き直しても続きではない", () => {
    assert.deepEqual(findingsOf("(one\n\n(two) here.\n", en), ['"(" is never closed']);
  });

  it("段落をまたいでも、同じ節の中なら組にする（詩の連、長い引用）", () => {
    assert.deepEqual(findingsOf("(Pass, pass, ye brigades,\n\nLo, your army follows.)\n", en), []);
  });

  it("見出しで区切った節を越えては組にしない", () => {
    assert.deepEqual(findingsOf("## A\n\n(open here.\n\n## B\n\nclosed here).\n", en), ['"(" is never closed', '")" closes nothing that was opened']);
  });

  it("見出しの中の括弧も、見出しごとに組にする", () => {
    assert.deepEqual(findingsOf("# 会議\n\n## (1) 計画について (2) 未来の学校 -教育ビジョン-」（素案）について\n\n本文です。\n"), [
      "「」」に対応する開きがありません",
    ]);
    assert.deepEqual(findingsOf("# 会議\n\n## 資料（別紙\n\n本文です。\n"), ["「（」が閉じていません"]);
    assert.deepEqual(findingsOf("## The plan (draft\n\nBody text.\n", en), ['"(" is never closed']);
  });

  it("組になった見出し、番号の印、コードとリンクの中の括弧は言わない", () => {
    assert.deepEqual(findingsOf("# 会議\n\n## (1) 「未来の学校」（素案）について\n\n本文です。\n"), []);
    assert.deepEqual(findingsOf("## Calling `run(` here\n\nBody text.\n", en), []);
    assert.deepEqual(findingsOf("## See [the guide (v2](https://example.com/)\n\nBody text.\n", en), []);
    assert.deepEqual(findingsOf("見出しの無い文書（です。\n"), ["「（」が閉じていません"]);
  });

  it("visibleHeading: 見える字だけを残し、位置を見出しの始まりからに保つ", () => {
    const source = "## A `b(` c";
    assert.equal(
      visibleHeading(source, { start: 0, end: source.length }, [
        { start: 3, end: 5 },
        { start: 9, end: 11 },
      ]),
      "   A      c",
    );
    assert.equal(visibleHeading(source, { start: 0, end: source.length }, []), " ".repeat(source.length));
  });

  it("次の段落を同じ引用符で始める台詞は、続きとして数えない", () => {
    assert.deepEqual(findingsOf("“I went out,\n\n“and came back.”\n", en), []);
  });

  it("行ごとに引用符で開き直し、終わりで一度だけ閉じる詩の引用は、続きとして数えない", () => {
    // Walt Whitman, "Going Somewhere", Leaves of Grass (1891-92)（パブリックドメイン）。
    const verse = [
      "  Ended our talk--“The sum, concluding all we know of old or modern",
      "      learning, intuitions deep,",
      "  “Of all Geologies--Histories--of all Astronomy--of Evolution,",
      "      Metaphysics all,",
      "  “Is, that we all are onward, onward, speeding slowly, surely bettering,",
      "  “Life, life an endless march, an endless army, (no halt, but it is",
      "      duly over,)",
      "  “All bound as is befitting each--all surely going somewhere.”",
    ].join("\n");
    assert.deepEqual(findingsOf(`${verse}\n`, en, "a.txt"), []);
    assert.deepEqual(bracketProblems(`${verse}\nThen “a” and “b”.`), []);
  });

  it("行の頭で開き直した引用が閉じなければ、開きをすべて数える。閉じた後ろの余った閉じも数える", () => {
    assert.deepEqual(
      bracketProblems("He said “one\n“two\n“three").map((problem) => problem.offset),
      [8, 13, 18],
    );
    assert.deepEqual(
      bracketProblems("He said “one\n“two\n“three.”\nThen it ended.”").map((problem) => problem.kind),
      ["unopened"],
    );
  });

  it("前の詩で閉じ忘れた引用は、空行の後ろの詩の、行ごとに開き直す引用の続きにしない", () => {
    const poems = [
      "And at last I said, “These are not leaves,",
      "Why, can you not see they are days?",
      "",
      "",
      "The Second Stone",
      "",
      "She told me:",
      "“The sum of it all",
      "“Is that we go on,",
      "“All of us, somewhere.”",
    ].join("\n");
    assert.deepEqual(
      bracketProblems(poems).map((problem) => problem.offset),
      [poems.indexOf("“These")],
    );
  });

  it("行の頭で一度だけ開いた引用符は、中に引いた言葉として組にする", () => {
    assert.deepEqual(
      bracketProblems("He said “I told her\n“go away” and left.”").map((problem) => problem.kind),
      [],
    );
    assert.deepEqual(
      bracketProblems("He said “I told her\n“go away” and left.").map((problem) => problem.kind),
      ["unclosed"],
    );
  });

  it("コードの中と、URL に続けて書いた括弧（読み手には見える）", () => {
    assert.deepEqual(findingsOf("`(` と ``「`` はコード。\n\nサイト（https://example.jp/）をご覧ください。\n"), []);
    assert.deepEqual(findingsOf("サイト（https://example.jp/をご覧ください。\n"), ["「（」が閉じていません"]);
  });

  it("コードに書いた URL の直後の閉じ括弧も、読み手には見える", () => {
    assert.deepEqual(findingsOf("- **接続先**：サーバーの住所（`https://example.jp`）。設定に書く\n"), []);
    assert.deepEqual(findingsOf("住所（`https://example.jp`）と（`https://example.com/a`）です。\n"), []);
    assert.deepEqual(findingsOf("住所（`https://example.jp`です。\n"), ["「（」が閉じていません"]);
    assert.deepEqual(findingsOf("住所は `https://example.jp`）です。\n"), ["「）」に対応する開きがありません"]);
  });

  it("IPv6 のアドレスを書いた URL の角括弧は URL の字", () => {
    assert.deepEqual(findingsOf("The file for the IPv6 address:\n\n   https://[2001:db8:8:4::2]/.well-known/security.txt\n", en, "a.txt"), []);
    assert.deepEqual(findingsOf("The host (https://[2001:db8::1]/ is down.\n", en), ['"(" is never closed']);
  });

  it("テキストの文書でも動く", () => {
    assert.deepEqual(findingsOf("資料（別紙を参照してください。\n", ja, "a.txt").length, 1);
  });
});

describe("withRunOnRestored", () => {
  it("URL の覆いが飲み込んだ ASCII でない字を戻す。字のまま見える範囲の外は戻さない", () => {
    const url = "https://a.jp/";
    const source = `x（${url}）y`;
    // 本文では URL の覆いが、空白が来るまでの「）y」まで覆っている。
    const prose = `x（${" ".repeat(url.length + 2)}`;
    assert.equal(withRunOnRestored(prose, source, [{ start: 0, end: source.length }]), `x（${" ".repeat(url.length)}）y`);
    assert.equal(withRunOnRestored(prose, source, []), prose);
    assert.equal(withRunOnRestored("", "", []), "");
  });

  it("コードの中の URL は、コードが終わった後ろの見える字だけを戻す", () => {
    const code = "`https://a.jp`";
    const source = `x（${code}）y`;
    const prose = `x（${" ".repeat(code.length + 2)}`;
    const texts = [
      { start: 0, end: 2 },
      { start: 2 + code.length, end: source.length },
    ];
    assert.equal(withRunOnRestored(prose, source, texts), `x（${" ".repeat(code.length)}）y`);
    assert.equal(withRunOnRestored(prose, source, texts.slice(0, 1)), prose);
  });
});

describe("isLabelInAside", () => {
  const LABEL_LINE = "- 事例1）受け付ける。\n";
  /** LABEL_LINE の後ろに aside を置いた節と、aside の中で before の後ろの最初の閉じの位置。 */
  const sectionWith = (aside: string, before: string, labelLine = LABEL_LINE): [string, number] => {
    const text = `${labelLine}${aside}`;
    return [text, text.indexOf("）", labelLine.length + aside.indexOf(before))];
  };

  it("句読点の後ろの番号の印で、行の頭でも使い、同じ行の後ろの閉じで開いた括弧がすべて閉じれば印", () => {
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例3）まで同じ。）", "事例3"), 1), true);
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例12）まで同じ。）", "事例12"), 1), true);
    assert.equal(isLabelInAside(...sectionWith("（a（以下、事例3）まで同じ。））", "事例3", "  * 事例9）x\n"), 2), true);
  });

  it("どれか一つでも欠ければ印ではない", () => {
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例3）まで同じ。）", "事例3"), 2), false);
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例3）まで同じ。）", "事例3", ""), 1), false);
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例3）まで同じ。）", "事例3", "注1）受け付ける。\n"), 1), false);
    assert.equal(isLabelInAside(...sectionWith("書類（以下 事例3）まで同じ。）", "事例3"), 1), false);
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例）まで同じ。）", "事例"), 1), false);
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例3）まで\n同じ。）", "事例3"), 1), false);
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例3）まで（同じ）", "事例3"), 1), false);
    assert.equal(isLabelInAside(...sectionWith("書類（以下、事例3）まで、4）", "事例3"), 1), false);
    assert.equal(isLabelInAside("", 0, 0), false);
  });
});

describe("isLabelClose", () => {
  it("行の頭か空白・句読点の後ろの三文字までの印と、数の後ろの閉じ", () => {
    assert.equal(isLabelClose("1) 確認", 1), true);
    assert.equal(isLabelClose("上記事例2）", 5), true);
    assert.equal(isLabelClose("資料をみる）", 5), false);
    assert.equal(isLabelClose("", 0), false);
  });
});

describe("unbalanced-bracket: a curly quote written as the inch mark", () => {
  it("a number, the mark, then a unit opens and closes nothing", () => {
    assert.deepEqual(findingsOf("The barometer falls 1 mb/hr (.029 “Hg/hr) as the wind rises.\n", en), []);
    assert.deepEqual(findingsOf("Pressure at sea level is 29.92”Hg on average.\n", en), []);
    assert.deepEqual(findingsOf("It fell to 28.5 “Hg, and he called it “the big one” later.\n", en), []);
  });

  it("a quote after a number is still a quote, and an unclosed one is still said", () => {
    assert.deepEqual(findingsOf("In 1969 “Hurricane Camille” struck the coast.\n", en), []);
    assert.deepEqual(findingsOf("In 1969 “Hurricane Camille struck the coast.\n", en), ['"“" is never closed']);
    assert.deepEqual(findingsOf("In 1969 “Camille fell 2 “Hg at landfall.\n", en), ['"“" is never closed', '"“" is never closed']);
    assert.deepEqual(findingsOf("In 1969 “Hurricane Camille struck” the coast, and “it was over.\n", en), ['"“" is never closed']);
    assert.deepEqual(findingsOf("Smith, 1996:”Hurricane landfall” was the paper.\n", en), [
      '"”" closes nothing that was opened',
      '"”" closes nothing that was opened',
    ]);
    assert.deepEqual(findingsOf("The pipe is 12” wide.\n", en), ['"”" closes nothing that was opened']);
  });
});

describe("isInchMark", () => {
  it("between a number and a unit, with nothing in the paragraph left to close it", () => {
    assert.equal(isInchMark(".015 “Hg/hr)", 5, false), true);
    assert.equal(isInchMark("29.92”Hg", 5, false), true);
    assert.equal(isInchMark("2.5 “Hg\n\nsaid “so”", 4, false), true);
    assert.equal(isInchMark("28.5 “in, said “so”", 5, false), true);
  });

  it("not after a whole number or a letter, not before a word or a space, not a closer while a quote is open, not an opener its paragraph closes", () => {
    assert.equal(isInchMark("1969 “Hg", 5, false), false);
    assert.equal(isInchMark("the “Hg", 4, false), false);
    assert.equal(isInchMark("2.5 “Hurricane", 4, false), false);
    assert.equal(isInchMark("12.5” wide", 4, false), false);
    assert.equal(isInchMark("29.92”Hg", 5, true), false);
    assert.equal(isInchMark("2.5 “Hg” hit", 4, false), false);
    assert.equal(isInchMark("2.5 (Hg", 4, false), false);
    assert.equal(isInchMark("", 0, false), false);
  });
});

describe("unbalanced-bracket: the mouth of an emoticon is not a bracket", () => {
  it("an emoticon quoted inside a parenthesis leaves the parenthesis whole", () => {
    assert.deepEqual(findingsOf('It reads symbols (e.g., ":-)"), short forms (e.g., "LOL"), and slang.\n', en), []);
    assert.deepEqual(findingsOf("She signed off with a wink ;) and left (for good).\n", en), []);
    assert.deepEqual(findingsOf('A sad face (":(") is scored low.\n', en), []);
  });

  it("a bracket after a colon inside a word still counts", () => {
    assert.deepEqual(findingsOf("The ratio, see note:) is fixed.\n\nThe list is final.\n", en), ['")" closes nothing that was opened']);
    assert.deepEqual(findingsOf("Leave a space after the colon (:) between the two names.\n", en), []);
  });

  it("isEmoticonMouth", () => {
    assert.equal(isEmoticonMouth(':-)"', 2), true);
    assert.equal(isEmoticonMouth(" ;(", 2), true);
    assert.equal(isEmoticonMouth("note:)", 5), false);
    assert.equal(isEmoticonMouth("(:)", 2), false);
    assert.equal(isEmoticonMouth("a)", 1), false);
    assert.equal(isEmoticonMouth("", 0), false);
  });

  it("半角の「｢｣」も鉤括弧として組にし、全角との幅の違いは指さない", () => {
    assert.deepEqual(findingsOf("子供たちの｢生きる力｣を育む。\n"), []);
    assert.deepEqual(findingsOf("目標を，｢英語で何ができるか」という観点から示す。\n"), []);
    assert.deepEqual(findingsOf("目標を，｢英語で何ができるかという観点から示す。\n"), ["「｢」が閉じていません"]);
  });
});

describe("unbalanced-bracket: a title's open bracket for its date", () => {
  it("does not report a title line that opens a bracket for its date and never closes it", () => {
    const poem = ["Song of the Harbour [1861-62", "", "  The ships come in at dawn,", "  and leave before the night.", ""].join("\n");
    assert.deepEqual(findingsOf(poem, en, "a.txt"), []);
    const dated = ["", "Lines for the Bridge [June 3, 1870", "", "  The river runs below.", ""].join("\n");
    assert.deepEqual(findingsOf(dated, en, "a.txt"), []);
  });

  it("still reports an open bracket inside a paragraph, without a number, on a long line, or with no title", () => {
    assert.equal(findingsOf("The ships come in [1861 and leave\nbefore the night.\n", en, "a.txt").length, 1);
    assert.equal(findingsOf("Song of the Harbour [an old tune\n\n  The ships come in.\n", en, "a.txt").length, 1);
    const long = `${"The ships come in at dawn and leave before the night, ".repeat(2)}[1861\n\nMore.\n`;
    assert.equal(findingsOf(long, en, "a.txt").length, 1);
    assert.equal(findingsOf("[1861-62\n\nMore.\n", en, "a.txt").length, 1);
  });
});

describe("unbalanced-bracket: a table cell closes its own brackets", () => {
  const table = (...rows: readonly string[]): string => ["| Week | Event |", "| --- | --- |", ...rows, ""].join("\n");

  it("reports a bracket left open, one that closes nothing, and one closed at another width", () => {
    assert.deepEqual(findingsOf(table("| 3 (August 4 | Harbour closes |"), en), ['"(" is never closed']);
    assert.deepEqual(findingsOf(table("| 3 | Harbour closes] |"), en), ['"]" closes nothing that was opened']);
    assert.deepEqual(findingsOf(table("| 3 | 港を閉める（予定) |")), ["「（」を「)」で閉じています（全角と半角が違います）"]);
  });

  it("does not pair a bracket across two cells", () => {
    assert.deepEqual(findingsOf(table("| 3 (August 4 | Harbour closes) |"), en), ['"(" is never closed', '")" closes nothing that was opened']);
  });

  it("leaves whole pairs, labels, code, links and an escaped bar alone", () => {
    const rows = ["| 3 (August 4) | 1) Harbour closes |", "| 4 | `close(` |", "| 5 | [the rota](https://example.com/a_(b)) |", "| 6 | (open \\| closed) |"];
    assert.deepEqual(findingsOf(table(...rows), en), []);
  });

  it("does not read a table inside a code block or a quotation", () => {
    assert.deepEqual(findingsOf(["```", table("| 3 (August 4 | Harbour closes |"), "```", ""].join("\n"), en), []);
    assert.deepEqual(findingsOf("> | Week | Event |\n> | --- | --- |\n> | 3 (August 4 | Closed |\n", en), []);
  });
});
