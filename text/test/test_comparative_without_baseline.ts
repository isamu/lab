import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { bareComparativesIn, listsOf } from "../packages/chaff/src/detectors/bare-comparative.ts";

// 比べる相手の無い比較（comparative-without-baseline）。例文はすべて自作。

const RULE = "comparative-without-baseline";

const findingsOf = (source: string, adapter = en): readonly string[] => namedRuleRun(RULE, `${source}\n`, adapter).findings;

describe("comparative-without-baseline: 比べる相手の無い比較", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
    await ja.prepare?.({ pos: true });
  });

  it("日本語の、相手の無い「より」「さらに」を言う", () => {
    assert.deepEqual(findingsOf("新しい版では、処理がさらに高速になりました。", ja), ["「さらに高速」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("私たちはより良い結果を届けます。", ja), ["「より良い」は、何と比べているかが書かれていません"]);
  });

  it("今より良くする目当て（より良い社会、より豊かな暮らし、より良いものにする）は、相手が今の状態なので言わない", () => {
    assert.deepEqual(findingsOf("この変化は、より良い社会を実現する好機です。", ja), []);
    assert.deepEqual(findingsOf("公開した後も、利用者の声を聞いて、より良いものにしていきます。", ja), []);
    assert.deepEqual(findingsOf("仕組みをより良いものにするため、運用の記録を残します。", ja), []);
    assert.deepEqual(findingsOf("地域の皆さんと、より豊かな暮らしを考えます。", ja), []);
  });

  it("「より良くする」「より簡単にする」は改める・易しくするの意味で、相手は今の状態なので言わない", () => {
    assert.deepEqual(findingsOf("手引きをより良くする提案は、いつでも歓迎します。", ja), []);
    assert.deepEqual(findingsOf("申請をより簡単にするため、書式を一つにまとめます。", ja), []);
    assert.deepEqual(findingsOf("利用者の声を聞いて、画面をより見やすくしていきます。", ja), []);
    assert.deepEqual(findingsOf("来月から、手続きをより簡単にします。", ja), []);
  });

  it("変わったことを言う「より速くなる」「より速くした」は、今までの何と比べたかを言う", () => {
    assert.deepEqual(findingsOf("新しい版で、検索がより速くなります。", ja), ["「より速く」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("新しい版で、検索をより速くしました。", ja), ["「より速く」は、何と比べているかが書かれていません"]);
  });

  it("目当ての語が続かない「より良い」「さらに」は言う", () => {
    assert.deepEqual(findingsOf("利用者に、より良いものを届けます。", ja), ["「より良い」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("新しい版で、社会の動きをより速く伝えます。", ja), ["「より速く」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("より良い社会保障を実現します。", ja), ["「より良い」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("新しい版は、より良いものに違いありません。", ja), ["「より良い」は、何と比べているかが書かれていません"]);
  });

  it("英語の、節を閉じる比べた形を言う", () => {
    assert.deepEqual(findingsOf("We rewrote the parser. The new engine is faster."), ['"faster" does not say what it is compared with']);
    assert.deepEqual(findingsOf("The cache was rebuilt. Lookups are now much more efficient."), ['"more efficient" does not say what it is compared with']);
  });

  it("相手が同じ文の前の節にある比較は言わない（even better、whereas、一方）", () => {
    assert.deepEqual(findingsOf("The index rose two percent; smaller firms performed even better."), []);
    assert.deepEqual(findingsOf("Loan prices for software firms fell sharply, whereas prices in other sectors were more stable."), []);
    assert.deepEqual(findingsOf("The cache was rebuilt. Lookups are still faster."), []);
    assert.deepEqual(findingsOf("検索の処理は遅くなった一方、集計の処理はさらに高速になりました。", ja), []);
  });

  it("相手を言わない比較は、even や whereas が離れた所にあっても言う", () => {
    assert.deepEqual(findingsOf("We even rewrote the parser. The new engine is faster."), ['"faster" does not say what it is compared with']);
    assert.deepEqual(findingsOf("検索の処理は遅くなりました。集計の処理はさらに高速になりました。", ja), [
      "「さらに高速」は、何と比べているかが書かれていません",
    ]);
  });

  it("副詞を挟んだ more も言い、一字の相手の語は語の頭だけで読む", () => {
    assert.deepEqual(findingsOf("We rewrote the stage. The pipeline is more computationally efficient."), [
      '"more computationally efficient" does not say what it is compared with',
    ]);
    assert.deepEqual(findingsOf("障害から復旧しました。新しい版はさらに高速です。", ja), ["「さらに高速」は、何と比べているかが書かれていません"]);
  });

  it("インラインコードの後ろの「より」は相手を受ける助詞", () => {
    assert.deepEqual(findingsOf("手本の文章が `relaxed` より長いこともあります。", ja), []);
    assert.deepEqual(findingsOf("`relaxed` を選びました。処理はさらに高速です。", ja), ["「さらに高速」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("新しい版の `v2` さらに高速です。", ja), ["「さらに高速」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("新しい版の \\` より高速です。", ja), ["「より高速」は、何と比べているかが書かれていません"]);
  });

  it("比べる相手が同じ文か前の二文にあれば言わない", () => {
    assert.deepEqual(findingsOf("従来方式では誤検出が多くありました。今回は閾値を調整しました。より高い精度で判定します。", ja), []);
    assert.deepEqual(findingsOf("従来より高速です。旧版に比べて、さらに高速になりました。", ja), []);
    assert.deepEqual(findingsOf("前回の版は遅いものでした。新しい版はさらに高速です。", ja), []);
    assert.deepEqual(findingsOf("The new engine is faster than version 2."), []);
    assert.deepEqual(findingsOf("The previous engine took a minute. The new one is faster."), []);
  });

  it("決まった言い方、名詞の前の比べた形、閉じない比較は言わない", () => {
    assert.deepEqual(findingsOf("より多くの人に届けます。より詳しくは付録を見てください。さらに、設定を保存します。", ja), []);
    assert.deepEqual(findingsOf("Get better results today. The engine runs faster on large files. The sooner the better."), []);
    assert.deepEqual(findingsOf("The model had better, more predictable results."), []);
  });

  it("条件か仮定の下の比較は、その条件の無い場合と比べている", () => {
    assert.deepEqual(findingsOf("視点をもう少し入れるとより良くなる。filter メソッドを使えばより簡潔に書けます。", ja), []);
    assert.deepEqual(findingsOf("Lists can be written as a paragraph if it looks better. We share it even when hiding it would be easier."), []);
    assert.deepEqual(findingsOf("Ending the partnership may be more appropriate."), []);
    assert.deepEqual(findingsOf("AとBはさらに高速です。", ja), ["「さらに高速」は、何と比べているかが書かれていません"]);
  });

  it("語に分かれた相手の語（これ・まで、で・は・なく）と、位置を言う「さらに上」", () => {
    assert.deepEqual(findingsOf("これまでは手間がかかったが、手続きがさらに簡単になった。", ja), []);
    assert.deepEqual(findingsOf("単なる支障ではなく、より重い支障がある場合に限る。", ja), []);
    assert.deepEqual(findingsOf("state を共通の親のさらに上に置く。", ja), []);
    assert.deepEqual(findingsOf("`COPY . .` を `RUN yarn install` より前に書いていた。", ja), []);
  });

  it("層の位置を言う比較（より低い層）は、いま述べている層と比べている", () => {
    assert.deepEqual(findingsOf("この方式は、より低い層で動作します。", ja), []);
    assert.deepEqual(findingsOf("この方式は、より低い速度で動作します。", ja), ["「より低い」は、何と比べているかが書かれていません"]);
  });

  it("取り除いた・差し引いた数との比較は、取り除く前の数と比べている", () => {
    assert.deepEqual(findingsOf("売上から季節の影響を取り除いた数で、景気の動きをより的確に把握できる。", ja), []);
    assert.deepEqual(findingsOf("売上から経費を差し引いた額で、利益をより正確に知ることができる。", ja), []);
    assert.deepEqual(findingsOf("新しい数で、景気の動きをより的確に把握できる。", ja), ["「より的確」は、何と比べているかが書かれていません"]);
  });

  it("「〜することで」の後ろの比較は、そうしなかったときと比べている", () => {
    assert.deepEqual(findingsOf("新しい担当者は、引き継ぎの記録を読むことで、仕事の流れをより早く覚えられます。", ja), []);
    assert.deepEqual(findingsOf("手順を図にすることで作業がより確実になる。", ja), []);
    assert.deepEqual(findingsOf("新しい担当者は、仕事の流れをより早く覚えられます。", ja), ["「より早く」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("作業がより確実になることで、手順を図にした。", ja), ["「より確実」は、何と比べているかが書かれていません"]);
  });

  it("鉤括弧の中の比較は、題や語を挙げたもの", () => {
    assert.deepEqual(findingsOf("詳しくは「申告がさらに簡単に！」のページを見てください。", ja), []);
    assert.deepEqual(findingsOf("詳しくは、申告がさらに簡単になったことを見てください。", ja), ["「さらに簡単」は、何と比べているかが書かれていません"]);
  });

  it("本日より（起点）と、語の一部の「より」は比較ではない", () => {
    assert.deepEqual(findingsOf("本日より受付を開始します。", ja), []);
    assert.deepEqual(findingsOf("学校・学年だより等で広く周知する。", ja), []);
  });

  it("語の無い文と語彙表", () => {
    assert.deepEqual(bareComparativesIn([], listsOf([])), []);
  });
});

describe("comparative-without-baseline: a compound aim, a set phrase, two examples", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
    await ja.prepare?.({ pos: true });
  });

  it("目当ての語で終わる複合語（より良い高齢社会、より良い地域社会）は、今より良くする目当てなので言わない", () => {
    assert.deepEqual(findingsOf("各国がより良い高齢社会を作ることに貢献できるよう環境整備を行う。", ja), []);
    assert.deepEqual(findingsOf("住民と一緒に、より良い地域社会を築いていきます。", ja), []);
  });

  it("目当ての語が頭なだけの複合語（社会保障）と、目当てでない複合語は言う", () => {
    assert.deepEqual(findingsOf("より良い社会保障制度を実現します。", ja), ["「より良い」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("私たちはより良い検索結果を届けます。", ja), ["「より良い」は、何と比べているかが書かれていません"]);
  });

  it("a set phrase ending in a comparative (to be more precise) compares nothing", () => {
    assert.deepEqual(findingsOf("The plaintiff did not create the database; or to be more precise, it created only part of it."), []);
    assert.deepEqual(findingsOf("The tool reads the file, or to be more specific, its first block."), []);
  });

  it("the same comparative outside the set phrase is still reported", () => {
    assert.deepEqual(findingsOf("The new parser is more precise."), ['"more precise" does not say what it is compared with']);
    assert.deepEqual(findingsOf("We want the engine to be more precise."), ['"more precise" does not say what it is compared with']);
  });

  const EXAMPLES = [
    "This version takes an overload for each type:",
    "",
    "```ts",
    "declare function len(s: string): number;",
    "declare function len(arr: any[]): number;",
    "```",
    "",
    "We can instead write one signature:",
    "",
    "```ts",
    "function len(x: any[] | string) { return x.length; }",
    "```",
    "",
  ];

  it("a comparison right after two code examples compares the second with the first", () => {
    assert.deepEqual(findingsOf([...EXAMPLES, "This is much better!"].join("\n")), []);
  });

  it("a comparison after only one code example, or away from the examples, is still reported", () => {
    const one = ["Install the package:", "", "```sh", "yarn add fast-lib", "```", "", "The new engine is faster."].join("\n");
    assert.deepEqual(findingsOf(one), ['"faster" does not say what it is compared with']);
    const later = [...EXAMPLES, "Callers can use it with any value.", "", "Our new engine is faster."].join("\n");
    assert.deepEqual(findingsOf(later), ['"faster" does not say what it is compared with']);
    // An example in an earlier section is not the one compared with.
    const sections = [
      "Use it like this:",
      "",
      "```ts",
      "run();",
      "```",
      "",
      "## Template checks",
      "",
      "Checks are stricter now.",
      "",
      "```ts",
      "check();",
      "```",
      "",
      "This behavior is more desirable.",
    ];
    assert.deepEqual(findingsOf(sections.join("\n")), ['"more desirable" does not say what it is compared with']);
    // A sentence that does not point at the example (The new engine) names its own subject.
    assert.deepEqual(findingsOf([...EXAMPLES, "The new engine is faster."].join("\n")), ['"faster" does not say what it is compared with']);
  });

  it("a comparison right after one example whose comment names the behaviour before is not reported", () => {
    const example = ["Checks are stricter now.", "", "```ts", "// Used to error, now doesn't.", "check();", "```", "", "This behavior is more desirable."];
    assert.deepEqual(findingsOf(example.join("\n")), []);
    // Without that comment, the one example gives no baseline.
    assert.deepEqual(findingsOf(example.filter((line) => !line.startsWith("//")).join("\n")), ['"more desirable" does not say what it is compared with']);
    // "used to" in prose ("is used to") does not name a baseline.
    assert.deepEqual(findingsOf("The flag is used to cache results. Builds are faster."), ['"faster" does not say what it is compared with']);
  });

  it("「さらに新たな」、ほかの手立てがあると言う比較、「〜とよい」の中の比較は言わない", () => {
    assert.deepEqual(findingsOf("届いた記録から、さらに新たな記録が生じた場合の扱いを決める。", ja), []);
    assert.deepEqual(findingsOf("この言語にはより安全な繰り返しの書き方があるため、古い構文は使う場面が限られます。", ja), []);
    assert.deepEqual(findingsOf("手引きでは、目指す姿をより明確に示していただけるとよい。", ja), []);
    // 手立てでも願いでもない比較は、これまでどおり言う。
    assert.deepEqual(findingsOf("新しい版はより安全な作りです。", ja), ["「より安全」は、何と比べているかが書かれていません"]);
    assert.deepEqual(findingsOf("新しい画面では、手順をより明確に示していただけます。", ja), ["「より明確」は、何と比べているかが書かれていません"]);
  });
});
