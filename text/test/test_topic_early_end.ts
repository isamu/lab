import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { profileFor } from "../packages/chaff/src/profile/for-file.ts";
import { EMPTY } from "../packages/chaff/src/config/load.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// topic-predicate-distance: 主題（〜は）の節が、括弧の終わり、読み手への頼み、言い直した主題などの形で先に閉じる文。対になる文は数え続ける。
// 例文はすべて自作。

before(async () => {
  await ja.prepare?.({ pos: true });
});

const RULE = "topic-predicate-distance";
const RULES = loadRules("ja");
const GENRE = "blog/essay";

const reported = (source: string): boolean =>
  runRules(
    buildDocument("a.md", `${source}\n`, ja, undefined, profileFor(EMPTY, "a.md", source, "ja", GENRE)),
    RULES,
    { [RULE]: "normal" },
    false,
    GENRE,
  ).findings.some((finding) => finding.rule === RULE);

const notCounted = (...sources: readonly string[]): void => sources.forEach((source) => assert.equal(reported(source), false, source));
const counted = (...sources: readonly string[]): void => sources.forEach((source) => assert.equal(reported(source), true, source));

/** A long stretch with no topic and no subject of its own, to put a sentence over the limit. */
const LONG = "駅前の古い商店街を抜けて川沿いの細い道をゆっくり歩きながら、季節ごとに変わる花や木の名前をひとつずつ手帳に書き留め、";

describe("topic-predicate-distance: 括弧の中の主題", () => {
  it("注の中の主題は、括弧が閉じるところか、注の句点で述語を得る", () => {
    notCounted(
      `町の倉庫にある本（傷んだ本は別の棚に移し、貸し出しを止めています）を、${LONG}夏の終わりまでに新しい図書室へ運びます。`,
      `参加を申し込んだ家族（去年から続けている家族は除く。）に、${LONG}夏の終わりまでに案内の手紙を届けます。`,
    );
  });

  it("述語の無い注の中の「は」と、括弧の前にある主題は、数え続ける", () => {
    counted(
      `代理の人（本人が来る場合は、本人）による確認を受けて、${LONG}用意した記録を係の人に渡して、夏の終わりまでに手続きを終えてください。`,
      `私たちの会は、去年の記録（春の分は別の冊子にあります）を読み直して、${LONG}夏の終わりまでに一冊の本にまとめます。`,
    );
  });
});

describe("topic-predicate-distance: 主題ごとに値が並ぶ文", () => {
  it("値がすぐ後ろにあり、次の主題が続くなら、そこで閉じる", () => {
    notCounted(
      "来館者は三千二百人（前の年は二千九百人）、貸出は四万一千冊（前の年は三万八千冊）、返却は四万冊（前の年は三万七千冊）、予約は二千七百件（前の年は二千六百件）、寄贈は百九十冊（前の年は百八十冊）となりました。",
      "春の来館者は三千二百人（前の年より三百人の増加）となり、新しく作った子どものための部屋と夜の朗読会が口コミで広がって遠くの町から訪ねる人が増えたことで、一年の来館者は一万二千人（前の年より千人の増加）となりました。",
    );
  });

  it("値の前に接頭の「計」が付いても、値と読む（自作）", () => {
    notCounted(
      "このため、各支店の実績を集計して人件費を算定し直すと、東支店分は計12,345,678円、西支店分は計9,876,543円となることから、その金額を基に今年度の予算を改めて組み直すと、東支店の予算は計15,000,000円、西支店の予算は計11,000,000円となる。",
    );
  });

  it("「〜となり、」の後ろの主題が別の述語を得る文は、数え続ける", () => {
    counted(
      `前の計画は三月で最後の年となり、今年の春は新しい計画の一年目にあたるはずでしたが、${LONG}見通しを立てることが難しいと考えて、その始まりを延ばしました。`,
    );
  });
});

describe("topic-predicate-distance: 「〜とされ、」「〜であり、」「〜が、」の後ろ", () => {
  it("言われていることの後ろに、文末の述語の主語が立つ", () => {
    notCounted(
      "この渡り鳥は湿地に広く住んでいるとされ、川の河口、海沿いの干潟、山あいの湖、町はずれの池、田んぼの用水路、公園の水辺、港の岸壁、使われなくなった塩田の跡などで、毎年の冬に多くの群れの姿が報告されています。",
    );
  });

  it("後ろに主語が無ければ、数え続ける", () => {
    counted(`この渡り鳥は湿地に広く住んでいるとされ、${LONG}川の河口や海沿いの干潟を毎年の冬に訪ね歩いて数えている。`);
  });

  it("後ろの節が別の場の主題（〜では、）か「〜のは」を持つ", () => {
    notCounted(
      `主な仕事は預かった荷物を守ることであり、北の倉庫では、${LONG}荷物を受け取った日の夕方までに記録を付けて、係の人に渡しています。`,
      `この決まりは町の案内に書き込まれるが、隣の町の図書館では、${LONG}働く人に受け入れられやすいように別の呼び名を付けている。`,
      `名前を伏せるのは思ったことを書いてもらうための工夫であり、外の人に読んでもらうことが大切にされるのは、${LONG}選び方に偏りが無いことを確かめるためであった。`,
    );
  });

  it("「〜ではありません」の「では」は場ではなく、二つの「である」は同じ主題を言う", () => {
    counted(
      `この案内は旅の支度を助けるための冊子であり、${LONG}町の暮らしを詳しく書いた専門書ではありません。`,
      `この布は白のほか黄色などの明るい色の布であり、日の光との関係では、${LONG}${LONG}夏の部屋を涼しく保つために窓の外に張る布である。`,
    );
  });
});

describe("topic-predicate-distance: 行いの主題、「〜ておりまして、」、問い、言い直した主題", () => {
  it("行いを言う主題は「〜が、」で閉じる", () => {
    notCounted(`写真を無断で使うことは考えていないと思うが、${LONG}急いで作った資料の中に誰かの写真が紛れ込んでしまう場合がある。`);
  });

  it("「〜ておりまして、」は、後ろに別の主題か主語があれば閉じる", () => {
    notCounted(`この公園は町の人の憩いの場になっておりまして、${LONG}夕方まで過ごす人の数が毎年少しずつ増えております。`);
    counted(`私たちは町の公園の手入れを続けておりまして、${LONG}来年の春までに新しい花壇を作るつもりで準備をしております。`);
  });

  it("問いは「〜は、なぜかというと、」「〜のかというところ」で閉じる", () => {
    notCounted(
      `早起きが得なのは、なぜかというと、${LONG}まだ誰もいない道を一人で静かに歩けるからだと思っています。`,
      `この道の名前の由来はどんな話だったのかというところを、${LONG}古くから住んでいる方にゆっくりと聞かせてもらいたいと思っています。`,
    );
  });

  it("同じ主題を読点の後ろで言い直したら、その前の節で閉じる", () => {
    notCounted(`私は引っ越しが人より多いですから、${LONG}同じ町で暮らすのがよいという話を聞いても、私はすぐには納得できません。`);
    counted(`私は引っ越しが人より多くて、${LONG}同じ町で暮らすのがよいという話を聞いても、すぐには納得できません。`);
  });
});

describe("topic-predicate-distance: 理由の後ろで読み手に頼む文", () => {
  it("「〜ですので、」「〜ますので」の後ろが頼みや誘いなら閉じる", () => {
    notCounted(
      `行事の日程は次のとおりですので、${LONG}集まる場所と時刻をご家族の皆さまにもお知らせくださいますようお願いします。`,
      `この通りは夕方になると大変混み合いますから、${LONG}時間に余裕を持って早めに会場へ向かってください。`,
      `古い橋は雨の後に滑りやすくなりますので${LONG}遠回りでも新しい橋を渡りましょう。`,
    );
  });

  it("頼みでない文と、丁寧でない理由の文は、数え続ける", () => {
    counted(
      `私は古い地図を集めておりますので、${LONG}知らない町へ出かけるたびに本屋をのぞいて一枚ずつ買い足しています。`,
      `弟は朝が早い仕事をしているので、${LONG}夜の九時には家の明かりを消して静かに休んでいます。`,
    );
  });
});
