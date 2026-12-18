import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { licenceNameSpans } from "../packages/chaff/src/detectors/licence-notice.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 文書の最後に掲載先が付けた利用条件の断り書きは、本文の文末の調子とも英数字の空け方とも比べない。例文はすべて自作。

const findingsOf = (rule: string, source: string): readonly string[] => namedRuleRun(rule, source, ja, "a.md", "academic/paper").findings;

const body = [
  "# 調査の概要",
  "",
  "本稿は図書館の電子資料の契約を扱う。",
  "契約の数は年ごとに増えている。",
  "多くの大学がOA出版の費用を負担している。",
  "費用の分け方は機関ごとに異なる。",
  "今後の課題は費用の見通しである。",
  "",
].join("\n");

const notice = "本稿は表示 4.0 版 パブリック・ライセンスの下に提供されています。ライセンスの条件は https://example.org/licenses/by/4.0/ でご確認ください。\n";

describe("文書の最後の利用条件の断り書き", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("ライセンスの名前と URL を書いた最後の短い段落は、文末の調子にも空け方にも数えない", () => {
    assert.deepEqual(findingsOf("no-mixed-desumasu", `${body}\n${notice}`), []);
    assert.deepEqual(findingsOf("latin-spacing", `${body}\n${notice}`), []);
  });

  it("リンクで書いた条件の本文も URL と同じに読む", () => {
    const linked = "本稿は[表示 4.0 版 パブリック・ライセンス](https://example.org/licenses/by/4.0/)の下に提供されています。\n";
    assert.deepEqual(findingsOf("latin-spacing", `${body}\n${linked}`), []);
  });

  it("公開の利用許諾の名前と版を書いた断り書きは、URL が無くても断り書きと読む", () => {
    const named = "当館だよりの本文は、クリエイティブ・コモンズ 表示 4.0 国際 ライセンスの下に提供されています。\n";
    assert.deepEqual(findingsOf("no-mixed-desumasu", `${body}\n${named}`), []);
    assert.deepEqual(findingsOf("no-mixed-desumasu", `${body}\n${named}\n<!-- https://example.org/ -->\n`), []);
  });

  it("中黒でつないで一語に書いた名前も読む", () => {
    const joined = "当館だよりの本文は、クリエイティブ・コモンズ・ライセンス 4.0 の下に提供されています。\n";
    assert.deepEqual(findingsOf("no-mixed-desumasu", `${body}\n${joined}`), []);
  });

  it("公開の利用許諾の名前だけで版の無い結びは、書き手の本文として数える", () => {
    const about = "今後はクリエイティブ・コモンズのライセンスの選び方も扱います。\n";
    assert.equal(findingsOf("no-mixed-desumasu", `${body}\n${about}`).length, 1);
    const versions = "クリエイティブ・コモンズのライセンスの選び方は第 4 回で扱います。\n";
    assert.equal(findingsOf("no-mixed-desumasu", `${body}\n${versions}`).length, 1);
  });

  it("文書の途中に置いた段落、URL の無い段落、ライセンスの語の無い段落、長い最後の段落は本文として数える", () => {
    assert.equal(findingsOf("no-mixed-desumasu", `${notice}\n${body}`).length, 2);
    const unlinked = "本稿は表示 4.0 版 パブリック・ライセンスの下に提供されています。条件は当館の窓口でご確認ください。\n";
    assert.equal(findingsOf("no-mixed-desumasu", `${body}\n${unlinked}`).length, 2);
    const unnamed = "本稿の 4.0 版 の資料は https://example.org/data/ にあります。詳しくは窓口でご確認ください。\n";
    assert.equal(findingsOf("no-mixed-desumasu", `${body}\n${unnamed}`).length, 2);
    const long = [
      "本稿は表示 4.0 版 パブリック・ライセンスの下に提供されています。",
      "資料は図書館で閲覧できる。",
      "複写は窓口で受け付ける。",
      "条件は https://example.org/licenses/by/4.0/ で確かめられる。",
      "",
    ].join("\n");
    assert.equal(findingsOf("no-mixed-desumasu", `${body}\n${long}`).length, 1);
  });

  it("ライセンスの語と URL が別の文にある結びと、後ろに箇条書きが続く段落は本文として数える", () => {
    const apart = "本稿の資料のライセンスは選び直しています。詳しくは https://example.org/data/ でご確認ください。\n";
    assert.equal(findingsOf("no-mixed-desumasu", `${body}\n${apart}`).length, 2);
    assert.equal(findingsOf("no-mixed-desumasu", `${body}\n${notice}\n- 付録の一覧\n- 用語の一覧\n`).length, 2);
  });
});

describe("利用許諾の正式な名前の空け方", () => {
  const packed = "# 記録\n\n会議は3時に始まった。参加は12人だった。次回は5月に開く。資料は8部を配った。";

  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("版まで書いた名前の中は数えず、名前の外は数える", () => {
    assert.deepEqual(
      findingsOf("latin-spacing", `${packed}本文はクリエイティブ・コモンズ 表示 - 継承 4.0 国際 ライセンスで公開する。会場は当館だった。\n`),
      [],
    );
    assert.equal(findingsOf("latin-spacing", `${packed}本文はクリエイティブ・コモンズ 表示 4.0 国際 ライセンスで公開し、印刷は 7 部とする。\n`).length, 2);
  });

  it("名前の前の端は、書き手の空け方として数える", () => {
    const spaced = "窓は AI で、壁は URL で、床は PC で、扉は HTML で作る。";
    assert.equal(findingsOf("latin-spacing", `# 記録\n\n${spaced}本文はCreative Commons BY 4.0 で公開する。\n`).length, 1);
    assert.equal(findingsOf("latin-spacing", `# 記録\n\n${spaced}本文は Creative Commons BY 4.0 で公開する。\n`).length, 0);
  });

  it("範囲は名前からかなか句読点までで、版の番号を持つものだけ", () => {
    const names = ja.lexicons["licence-name"] ?? [];
    const spanned = (text: string): readonly string[] => licenceNameSpans(text, names).map((span) => text.slice(span.start, span.end));
    assert.deepEqual(spanned("本文はクリエイティブ・コモンズ 表示 4.0 国際 ライセンスで公開する。"), ["クリエイティブ・コモンズ 表示 4.0 国際 ライセンス"]);
    assert.deepEqual(spanned("Creative Commons BY 4.0 （表示）で公開する。"), ["Creative Commons BY 4.0"]);
    assert.deepEqual(spanned("クリエイティブ・コモンズを 4.0 版で説明する。"), []);
    assert.deepEqual(spanned("クリエイティブ・コモンズ 4 種類"), []);
    assert.deepEqual(spanned(""), []);
  });
});
