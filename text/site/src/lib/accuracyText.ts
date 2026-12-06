// The accuracy page's text in both languages. The numbers are not here: they come from site/src/data/accuracy.json,
// which scripts/accuracy.ts writes from a run of isamu/chaff-corpus. A `code` span is written between backticks.
type Lang = "ja" | "en";

export type AccuracyText = {
  readonly title: string;
  readonly description: string;
  readonly intro: readonly string[];
  readonly overallHeading: string;
  readonly documents: string;
  readonly judged: string;
  readonly correct: string;
  readonly falsePositive: string;
  readonly precision: string;
  readonly missed: string;
  readonly toJudge: string;
  readonly byGenreHeading: string;
  readonly byGenreNote: string;
  readonly genre: string;
  readonly byOriginHeading: string;
  readonly byOriginNote: string;
  readonly origin: string;
  readonly originNames: Readonly<Record<string, string>>;
  readonly meaningHeading: string;
  readonly meaning: readonly string[];
  readonly notCoveredHeading: string;
  readonly notCovered: readonly { readonly title: string; readonly body: string }[];
  readonly sourceHeading: string;
  readonly chaffjsVersion: string;
  readonly labCommit: string;
  readonly corpusCommit: string;
  readonly measuredOn: string;
  readonly runCommand: string;
  readonly notRunNote: string;
  readonly regenerate: string;
  readonly corpusLink: string;
  readonly reportLink: string;
  /** The heading anchor of the guide's section on reporting a wrong finding (guide/commands). */
  readonly reportAnchor: string;
};

const en: AccuracyText = {
  title: "How accurate chaff is",
  description:
    "chaff's precision measured on real Japanese and English documents, where a person judged every finding correct, a false positive or missed.",
  intro: [
    "chaff's accuracy is measured on real documents, not on examples written for it. isamu/chaff-corpus holds Japanese and English documents (contracts, statutes, company rules, government guidance, minutes, reports and more) and a person's judgement of each finding chaff gives on them: correct, a false positive, or a finding chaff should give and does not (missed).",
    "The numbers below are from one run of the corpus's runner over the chaff named at the bottom of the page. They are regenerated, not typed by hand.",
  ],
  overallHeading: "All documents",
  documents: "Documents",
  judged: "Judged findings",
  correct: "Correct",
  falsePositive: "False positives",
  precision: "Precision",
  missed: "Missed",
  toJudge: "To judge",
  byGenreHeading: "By kind of document",
  byGenreNote: "A genre with few judged findings says little about chaff on that kind of document.",
  genre: "Genre",
  byOriginHeading: "Written by people and by models",
  byOriginNote:
    "Most documents were written by people. Some were written by a model for the corpus, to measure the rules on generated text.",
  origin: "Written by",
  originNames: { human: "people", ai: "a model" },
  meaningHeading: "What precision means here",
  meaning: [
    "Precision is the share of chaff's judged findings that were right: correct ÷ (correct + false positives). A false positive is a finding that is wrong for the document it was given on.",
    'Each false positive found there becomes a test and a fix in chaff. Where a rule is judged mostly wrong for a kind of document, that genre turns the rule off, and the report lists it under "did not run" with the reason.',
  ],
  notCoveredHeading: "What it does not cover",
  notCovered: [
    {
      title: "Missed findings are not in precision.",
      body: "They are counted on their own, and only those a person noticed and recorded. A mistake nobody noticed is in no number.",
    },
    {
      title: "Findings not yet read are left out.",
      body: '"To judge" counts findings nobody has judged yet; they enter precision once someone does.',
    },
    {
      title: "The documents are the corpus's.",
      body: "Other documents may be written differently. When chaff is wrong on one, `npx chaffjs feedback` drafts a report.",
    },
    {
      title: "Checks that read meaning are not measured here.",
      body: "`chaff test` asks an AI, and its answers are not part of this run. A mistake only a reader can find is recorded as missed under the `chaff test` check that asks about it, so it counts among the misses.",
    },
  ],
  sourceHeading: "Where the numbers come from",
  chaffjsVersion: "chaffjs version",
  labCommit: "chaff commit (isamu/lab)",
  corpusCommit: "Corpus commit (isamu/chaff-corpus)",
  measuredOn: "Measured on",
  runCommand: "Command, run in the corpus checkout",
  notRunNote: "Documents the run could not read (a source that has changed or could not be fetched)",
  regenerate:
    "To regenerate this page's numbers from a chaff-corpus checkout: `yarn accuracy --corpus <chaff-corpus checkout>` in isamu/lab's text/.",
  corpusLink: "isamu/chaff-corpus: the documents and every verdict",
  reportLink: "When a finding is wrong on your document",
  reportAnchor: "reporting-a-wrong-or-missed-finding",
};

const ja: AccuracyText = {
  title: "chaff の精度",
  description: "実在の日本語と英語の文書で、chaff の指摘一つ一つを人が「正しい・誤検出・見逃し」と判定して測った精度です。",
  intro: [
    "chaff の精度は、chaff のために書いた例ではなく、実在の文書で測っています。isamu/chaff-corpus に、日本語と英語の文書（契約書、法令、社内規程、行政の案内、議事録、報告書など）と、その上で chaff が出す指摘一つ一つを人が判定した結果を置いています。判定は「正しい」「誤検出」と、chaff が出すべきなのに出さない「見逃し」です。",
    "下の数字は、ページの最後に書いた版の chaff に、corpus の実行スクリプトを一度かけた結果です。手で書いた数字ではなく、作り直せます。",
  ],
  overallHeading: "全部の文書",
  documents: "文書",
  judged: "判定した指摘",
  correct: "正しい",
  falsePositive: "誤検出",
  precision: "精度",
  missed: "見逃し",
  toJudge: "未判定",
  byGenreHeading: "文書の種類ごと",
  byGenreNote: "判定した指摘の少ないジャンルの数字からは、その種類の文書での chaff について多くは言えません。",
  genre: "ジャンル",
  byOriginHeading: "人が書いた文書と、モデルが書いた文書",
  byOriginNote: "ほとんどは人が書いた文書です。一部は、生成した文章でルールを測るために、モデルに corpus 用に書かせました。",
  origin: "書いたもの",
  originNames: { human: "人", ai: "モデル" },
  meaningHeading: "ここでの精度の意味",
  meaning: [
    "精度は、判定した chaff の指摘のうち正しかったものの割合です。正しい ÷（正しい + 誤検出）で求めます。誤検出は、その文書にとって間違った指摘です。",
    "そこで見つかった誤検出は、一つ一つが chaff の試験と修正になります。ある種類の文書でほとんど外れると判定されたルールは、そのジャンルで止め、結果の「動かなかったルール」に理由と一緒に出します。",
  ],
  notCoveredHeading: "この数字に入っていないもの",
  notCovered: [
    {
      title: "見逃しは精度に入りません。",
      body: "見逃しは別に数えます。数えるのは、人が気づいて記録したものだけです。誰も気づいていない誤りは、どの数字にも入りません。",
    },
    { title: "まだ読んでいない指摘は外します。", body: "「未判定」は、まだ誰も判定していない指摘の数です。判定されると精度に入ります。" },
    {
      title: "測ったのは corpus の文書です。",
      body: "ほかの文書は書き方が違うかもしれません。自分の文書で chaff が外れたら、`npx chaffjs feedback` で報告の下書きを作れます。",
    },
    {
      title: "意味を読む検査はここでは測っていません。",
      body: "`chaff test` は AI に聞くので、その答えはこの実行に入っていません。読まないと見つからない誤りは、それを問う `chaff test` の検査の見逃しとして記録し、見逃しの数に入れています。",
    },
  ],
  sourceHeading: "数字の出どころ",
  chaffjsVersion: "chaffjs の版",
  labCommit: "chaff のコミット（isamu/lab）",
  corpusCommit: "corpus のコミット（isamu/chaff-corpus）",
  measuredOn: "測った日",
  runCommand: "corpus の作業コピーで実行したコマンド",
  notRunNote: "読めなかった文書（出典が変わった、取得できなかった）",
  regenerate:
    "数字を作り直すには、chaff-corpus の作業コピーを用意して、isamu/lab の text/ で `yarn accuracy --corpus <chaff-corpus の作業コピー>` を実行します。",
  corpusLink: "isamu/chaff-corpus: 文書と、すべての判定",
  reportLink: "自分の文書で指摘が間違っていたら",
  reportAnchor: "誤った指摘や見逃しを報告する",
};

export const ACCURACY_TEXT: Readonly<Record<Lang, AccuracyText>> = { en, ja };
