import type { Texts } from "../ui.ts";
import type { FixMode, ModeReason } from "./mode.ts";

export type FixPlanText = {
  readonly usage: string;
  readonly notFound: (path: string) => string;
  readonly title: (path: string) => string;
  readonly about: (language: string, genre: string) => string;
  readonly intro: string;
  /** The genre's guide, as the first section: what the rewrite is held to. */
  readonly guideHeading: (name: string, genre: string) => string;
  readonly guideLead: string;
  readonly guideRules: (ids: string) => string;
  readonly constraintsHeading: string;
  readonly constraints: readonly string[];
  readonly modeHeading: string;
  readonly modeName: Readonly<Record<FixMode, string>>;
  /** In place of "Nothing to fix" when only the signs a reader sees are left. */
  readonly readForSigns: string;
  readonly modeReason: Readonly<Record<ModeReason, string>>;
  readonly modeWays: readonly string[];
  /** The depth the plan goes to, with what it means, and where it was chosen when it was. */
  readonly depthLine: (depth: string, meaning: string, setBy: string) => string;
  readonly depthSetBy: Readonly<Record<"flag" | "config", string>>;
  /** A rule's own depth, shown when it reaches past light. */
  readonly ruleDepth: string;
  readonly deeperHeading: string;
  readonly deeperNote: (chosen: string) => string;
  readonly deeperLine: (depth: string, spots: number) => string;
  readonly signalsHeading: string;
  readonly noSignals: string;
  readonly outlineLine: (measures: string) => string;
  readonly rulesHeading: string;
  readonly direction: string;
  readonly keep: string;
  readonly avoid: string;
  readonly example: string;
  readonly before: string;
  readonly after: string;
  readonly phrases: string;
  readonly spots: string;
  readonly at: (line: number) => string;
  readonly notRunHeading: string;
  readonly notExperimental: string;
  readonly checksHeading: string;
  readonly saveAs: (path: string) => string;
  readonly checksNote: string;
  /** With --all-ai-signs: the last constraint, which loops to the stop conditions instead of stopping at two passes. */
  readonly loopConstraint: string;
  readonly aiScoreHeading: string;
  /** The score in one line: the level, or why there is none, then the signs that showed. */
  readonly aiScoreLine: (level: string, signs: number, compared: number, shown: string) => string;
  readonly notScoredLine: (reason: string) => string;
  /** The AI-likeness rules with a finding, as a list; empty when none is left. */
  readonly aiRulesLine: (rules: string) => string;
  readonly sinceHeading: (path: string) => string;
  readonly sinceScore: (before: string, after: string) => string;
  readonly risenLead: string;
  readonly risenLine: (before: number, after: number) => string;
  readonly noneRisen: string;
  readonly stopHeading: string;
  readonly stopLines: readonly string[];
};

export const FIX_PLAN_TEXT: Texts<FixPlanText> = {
  ja: {
    usage:
      "使い方: chaff fix-plan <file> [--depth light|structure|register] [--all-ai-signs] [--before <元の文書>] [--experimental] [--genre <ジャンル>] [--no-guide] [--json]",
    notFound: (path) => `${path} がありません。`,
    title: (path) => `直す計画: ${path}`,
    about: (language, genre) => `言語 ${language}、ジャンル ${genre}`,
    intro:
      "chaff が機械で見つけた箇所と、それぞれの直す方向です。chaff は書き直しません。書き直すのは、この計画を読む人か AI です。直したら、最後の確かめのコマンドを実行してください。",
    guideHeading: (name, genre) => `指針: ${name}（${genre}）`,
    guideLead: "このジャンルのよい文書が満たすことです。書き直しはこれに沿わせ、書き終えたら一つずつ確かめてください。",
    guideRules: (ids) => `このジャンルで特に効く rule: ${ids}`,
    constraintsHeading: "守ること",
    constraints: [
      "事実、数、日付、条件、名前を変えない。",
      "元の文書に無い事実、人、数、原因、例を足さない。",
      "直すのに文書に無い具体（誰が、いつ、どれだけ）が要るときは、作らずに［ ］で空けて書き手に聞く。",
      "書き直しは 2 回まで。指摘を消すためだけに書き直しを繰り返さない。",
    ],
    modeHeading: "勧める直し方",
    modeName: {
      none: "直すところなし",
      light: "軽く直す（Light）",
      bold: "大胆に直す（Bold）",
      full: "全面書き直し（Full）",
      register: "文体を変える（Register）",
    },
    readForSigns: "読んで決める",
    modeReason: {
      chosen: "書き直しの深さが決めてあるので、その深さで直します。",
      "depth-limit": "chaff だけなら構成から書き直すことを勧めますが、決めてある深さが light なので、構成は残します。",
      "nothing-found": "chaff は何も見つけませんでした。",
      "signs-need-reading":
        "指摘を出したルールはありませんでした。人が書いたように読める、という意味ではありません。下の確かめの最後のコマンド（chaff test --checks ai-tells --dry-run）が確かめの名前を挙げるので、この文書の全体を読んで一つずつ確かめてください。満たさないものがあれば書き直します。深さが決めてあればその深さで、なければブログやエッセイは構成から、ほかの文書は節ごとに直します。すべて満たせば、残りは下の「止めるとき」です。",
      "all-deeper": "指摘はどれも、決めた深さより深く直すルールのものです。この深さで直すところはありません（下の「決めた深さより深いルール」）。",
      composite: "ai-generated-composite が出ています。文の言い回しを直しても、生成文の骨組みが残ります。",
      structure: "構成の項目のいくつもが、人の記事の 9 割を超えています（下の「構成の目標」）。文を直しても、見出しの立て方と節の形が残ります。",
      genre: "ブログやエッセイは、構成から書き直すほうが書き手の望みに合います。",
      signals: "文書全体を測るルールが 2 つ以上出ています。見出しの構成は残し、節ごとに文を書き直します。",
      spots: "指摘は箇所ごとです。指摘された所だけを直します。",
    },
    modeWays: [
      "軽く直す（深さ light）: 指摘された箇所だけ。",
      "大胆に直す（深さ light）: 見出しの構成は残し、節ごとに文を書き直す。",
      "全面書き直し（深さ structure）: 事実と主張を控えてから、構成から書き直す。頼まれた内容が「全面的に」「一から」なら、これを選ぶ。",
      "文体を変える（深さ register）: 全面書き直しに加えて、文体も変える（です・ます → である など）。chaff からは勧めません。--depth register で選びます。",
    ],
    depthLine: (depth, meaning, setBy) => `書き直しの深さ: ${depth}（${meaning}）${setBy}。`,
    depthSetBy: { flag: "。--depth で決めました", config: "。chaff.yaml の fix_plan.depth で決めました" },
    ruleDepth: "深さ",
    deeperHeading: "決めた深さより深いルール",
    deeperNote: (chosen) =>
      `次のルールも指摘を出しましたが、直す方向が深さ ${chosen} より深いので、この計画では直しません。直すときは、そのルールの深さを --depth に渡して計画を出し直してください。`,
    deeperLine: (depth, spots) => `深さ ${depth}、${String(spots)} 箇所`,
    signalsHeading: "文書全体の目印",
    noSignals: "文書全体を測るルールは、何も言っていません。",
    outlineLine: (measures) => `構成: ${measures}`,
    rulesHeading: "ルールごとの直し方",
    direction: "直す方向",
    keep: "変えないもの",
    avoid: "やりがちな間違い",
    example: "例",
    before: "前",
    after: "後",
    phrases: "言い回しごとの手がかり",
    spots: "見つけた箇所",
    at: (line) => `${String(line)} 行目`,
    notRunHeading: "動かなかったルール",
    notExperimental: "試験中のルールは動かしていません。--experimental を付けると見ます。",
    checksHeading: "直したあとの確かめ",
    saveAs: (path) => `書き直したものを ${path} に保存して、次を実行します。`,
    checksNote:
      "1 つめは書き直した文書の指摘、2 つめは事実が落ちていないか・足されていないか、3 つめは構成の変化です。数は chaff の出力から取り、形容詞で言わないでください。",
    loopConstraint: "下の「止めるとき」がすべて満たされるまで、書き直しと確かめを繰り返す（3 回まで）。3 回で残ったものは、残した理由と一緒に書き出す。",
    aiScoreHeading: "AI らしさの点",
    aiScoreLine: (level, signs, compared, shown) => `${level}（目印 ${String(signs)} / ${String(compared)}）${shown === "" ? "" : ": " + shown}`,
    notScoredLine: (reason) => `点は付きません（${reason}）。ルールの指摘だけで判断します。`,
    aiRulesLine: (rules) => (rules === "" ? "指摘の残る AI らしさのルール: なし" : `指摘の残る AI らしさのルール: ${rules}`),
    sinceHeading: (path) => `元の文書 ${path} と比べて`,
    sinceScore: (before, after) => `AI らしさの点: ${before} → ${after}`,
    risenLead: "書き直しで指摘が増えたルール（AI らしさ以外も含む）:",
    risenLine: (before, after) => `${String(before)} → ${String(after)} 件`,
    noneRisen: "指摘が増えたルールはありません。",
    stopHeading: "止めるとき",
    stopLines: [
      "AI らしさのルールの指摘が一つも残っていない（この計画の「ルールごとの直し方」に AI らしさのルールが無い）。",
      "AI らしさの点が low、または文書が短くて点が付かない。",
      "元の文書より指摘が増えたルールが無い（--before で比べた「元の文書と比べて」が空）。",
      "chaff compare が通る。除いた種類には理由がある。",
      "文書を読んで、chaff test --checks ai-tells（--dry-run で名前が分かる）の確かめをすべて満たしている。",
    ],
  },
  en: {
    usage:
      "usage: chaff fix-plan <file> [--depth light|structure|register] [--all-ai-signs] [--before <original>] [--experimental] [--genre <genre>] [--no-guide] [--json]",
    notFound: (path) => `${path} does not exist.`,
    title: (path) => `Fix plan: ${path}`,
    about: (language, genre) => `language ${language}, genre ${genre}`,
    intro:
      "What chaff found by machine, and how to rewrite each kind of spot. chaff does not rewrite; whoever reads this plan does, a person or an AI. When done, run the checks at the end.",
    guideHeading: (name, genre) => `Guide: ${name} (${genre})`,
    guideLead: "What a good document of this genre does. Rewrite toward it, and check the result against each line when done.",
    guideRules: (ids) => `Rules that matter most for this genre: ${ids}`,
    constraintsHeading: "Constraints",
    constraints: [
      "Keep every fact, number, date, condition and name.",
      "Add no fact, person, number, cause or example the original does not have.",
      "Where a fix needs a specific the text does not give (who, when, how much), do not invent it: leave [ ] and ask the writer.",
      "At most two passes. Do not rewrite again just to silence a finding.",
    ],
    modeHeading: "Recommended way",
    modeName: { none: "Nothing to fix", light: "Light", bold: "Bold", full: "Full rewrite", register: "Register change" },
    readForSigns: "Read it and decide",
    modeReason: {
      chosen: "A rewrite depth is set, so the plan goes to that depth.",
      "depth-limit": "On its findings alone chaff would rewrite from the structure up, but the depth set is light, so the structure stays.",
      "nothing-found": "chaff found nothing.",
      "signs-need-reading":
        "No rule reported a finding. That does not mean the text reads as human. The last command below (chaff test --checks ai-tells --dry-run) names the checks only a reader can make: read this whole document against each. If it fails one, rewrite it: at the depth set, or else a blog post or an essay from the structure up and any other document section by section. If it passes them all, what is left is 'When to stop' below.",
      "all-deeper":
        'Every finding comes from a rule that rewrites deeper than the depth set. There is nothing to fix at this depth (see "Rules deeper than the depth set" below).',
      composite: "ai-generated-composite fires. Fixing the wording would leave the skeleton of generated text.",
      structure:
        'Several structure measures lie past 90% of human articles (see "Structure targets" below). Fixing the sentences would leave the headings and the shape of the sections.',
      genre: "For a blog post or an essay, what the writer wants changed is usually the structure.",
      signals: "Two or more rules that measure the whole document fire. Keep the outline and rewrite the prose section by section.",
      spots: "The findings are single spots. Rewrite only those.",
    },
    modeWays: [
      "Light (depth light): only the flagged spots.",
      "Bold (depth light): keep the outline, rewrite the prose of each section.",
      'Full (depth structure): take an inventory of the facts and claims, then rewrite from the structure up. If the request says "from scratch", choose this.',
      "Register (depth register): a full rewrite that also converts the style (polite to plain endings, and so on). chaff never recommends it; choose it with --depth register.",
    ],
    depthLine: (depth, meaning, setBy) => `Rewrite depth: ${depth} (${meaning})${setBy}.`,
    depthSetBy: { flag: ", set by --depth", config: ", set by fix_plan.depth in chaff.yaml" },
    ruleDepth: "Depth",
    deeperHeading: "Rules deeper than the depth set",
    deeperNote: (chosen) =>
      `These rules fired too, but their direction goes deeper than ${chosen}, so this plan does not fix them. To fix them, give the rule's depth to --depth and print the plan again.`,
    deeperLine: (depth, spots) => `depth ${depth}, ${String(spots)} ${spots === 1 ? "spot" : "spots"}`,
    signalsHeading: "Document-level signals",
    noSignals: "None of the rules that measure the whole document said anything.",
    outlineLine: (measures) => `Outline: ${measures}`,
    rulesHeading: "How to rewrite, rule by rule",
    direction: "Direction",
    keep: "Keep",
    avoid: "Avoid",
    example: "Example",
    before: "before",
    after: "after",
    phrases: "Hints for the phrases found",
    spots: "Spots",
    at: (line) => `line ${String(line)}`,
    notRunHeading: "Rules that did not run",
    notExperimental: "The experimental rules did not run. Add --experimental to run them.",
    checksHeading: "Check after rewriting",
    saveAs: (path) => `Save the rewrite as ${path} and run:`,
    checksNote:
      "The first lists the rewrite's findings, the second checks that no fact was dropped or added, the third shows how the outline moved. Take the numbers from chaff's output, not adjectives.",
    loopConstraint:
      'Rewrite and check again until every line of "When to stop" below holds, at most three passes. List what is left after the third, with the reason it stays.',
    aiScoreHeading: "AI-likeness score",
    aiScoreLine: (level, signs, compared, shown) => `${level} (${String(signs)} of ${String(compared)} signs)${shown === "" ? "" : ": " + shown}`,
    notScoredLine: (reason) => `Not scored (${reason}). The rules' findings decide alone.`,
    aiRulesLine: (rules) => (rules === "" ? "AI-likeness rules with findings left: none" : `AI-likeness rules with findings left: ${rules}`),
    sinceHeading: (path) => `Against the original, ${path}`,
    sinceScore: (before, after) => `AI-likeness score: ${before} → ${after}`,
    risenLead: "Rules with more findings after the rewrite (any rule, not only AI-likeness):",
    risenLine: (before, after) => `${String(before)} → ${String(after)}`,
    noneRisen: "No rule has more findings than in the original.",
    stopHeading: "When to stop",
    stopLines: [
      'No AI-likeness rule has a finding left ("How to rewrite, rule by rule" lists none of them).',
      "The AI-likeness score is low, or the document is too short to score.",
      'No rule has more findings than in the original ("Against the original", from --before, lists none).',
      "chaff compare passes, and every kind left out has a reason.",
      "You have read the document, and it passes every check of chaff test --checks ai-tells (--dry-run names them).",
    ],
  },
};
