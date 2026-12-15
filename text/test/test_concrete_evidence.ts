import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import {
  evidenceSpans,
  familyWithSlots,
  hasNumeral,
  isClaim,
  isConditionHeading,
  isLabelOnly,
  isListEntry,
  isNavigationLine,
  namesAsEvidence,
  startsWithin,
  statesIntent,
  withSubsections,
  type AdviceWords,
  type IntentWords,
} from "../packages/chaff/src/detectors/concrete-evidence.ts";
import { indexLetterOf } from "../packages/chaff/src/detectors/lettered-index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { Finding, LanguageAdapter, StructureNode, Token } from "../packages/chaff/src/plugin.ts";

const RULE = "concrete-evidence-density";

const flaggedIn = (source: string, adapter: LanguageAdapter): string[] =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), { [RULE]: "strict" }, true, "business/report")
    .findings.filter((finding) => finding.rule === RULE)
    .map((finding) => String(finding.values["word"]));

/** 具体物の無い節を 3 つ並べ、最後の節だけ中身を変える。strict は 1 節から指摘する。 */
const ABSTRACT_EN = "We value openness. We believe in trust. We act with care.";
const ABSTRACT_JA = "考えかたを述べます。理念を語ります。姿勢を示します。";

const englishWith = (last: string): string => `# Values\n\n## Openness\n\n${ABSTRACT_EN}\n\n## Trust\n\n${ABSTRACT_EN}\n\n## Last\n\n${last}`;
const japaneseWith = (last: string): string => `# 方針\n\n## 公開\n\n${ABSTRACT_JA}\n\n## 信頼\n\n${ABSTRACT_JA}\n\n## 最後\n\n${last}`;

/** 最後の節だけ具体物を持つとき、指摘に残る節。 */
const OTHERS_EN = ["Openness", "Trust"];
const OTHERS_JA = ["公開", "信頼"];

const token = (surface: string, start: number, pos: string, features?: Readonly<Record<string, string>>): Token => ({
  surface,
  span: { start, end: start + surface.length },
  pos,
  ...(features === undefined ? {} : { features }),
});

const PLURAL = { Number: "Plur" };
const NUMBER_WORDS: ReadonlySet<string> = new Set(["forty", "fifteen", "twenty", "five", "one"]);

describe("hasNumeral", () => {
  it("数と読んだ語（NumType=Card）は数える", () => {
    assert.equal(hasNumeral([token("二", 0, "NOUN", { NumType: "Card" }), token("割", 1, "NOUN")]), true);
  });

  it("数の語のすぐ後ろが複数形の名詞なら数える（five minutes）", () => {
    assert.equal(hasNumeral([token("five", 0, "NUM"), token("minutes", 5, "NOUN", PLURAL)]), true);
  });

  it("数の語でも、後ろが複数形の名詞でなければ数えない（one of, one person）", () => {
    assert.equal(hasNumeral([token("one", 0, "NUM"), token("of", 4, "ADP")]), false);
    assert.equal(hasNumeral([token("one", 0, "NUM"), token("person", 4, "NOUN")]), false);
    assert.equal(hasNumeral([token("one", 0, "NUM")]), false);
  });

  it("複数形の名詞の前でも、数の語でなければ数えない（many minutes）", () => {
    assert.equal(hasNumeral([token("many", 0, "ADJ"), token("minutes", 5, "NOUN", PLURAL)]), false);
  });

  it("ハイフンで前の語に続く数は合成語の部品（one-on-one meetings）", () => {
    const tokens = [
      token("one", 0, "NUM"),
      token("-", 3, "X"),
      token("on", 4, "ADP"),
      token("-", 6, "X"),
      token("one", 7, "NUM"),
      token("meetings", 11, "NOUN", PLURAL),
    ];
    assert.equal(hasNumeral(tokens), false);
  });

  it("ハイフンが前にあっても、離れていれば部品ではない（- two days）", () => {
    assert.equal(hasNumeral([token("-", 0, "X"), token("two", 2, "NUM"), token("days", 6, "NOUN", PLURAL)]), true);
  });

  it("括弧が前に付いても数える（(two days)）", () => {
    assert.equal(hasNumeral([token("(", 0, "X"), token("two", 1, "NUM"), token("days", 5, "NOUN", PLURAL)]), true);
  });

  it("品詞が無ければ何も言わない", () => {
    assert.equal(hasNumeral([]), false);
  });

  it("解析器が名詞と読んだ数の語（forty）も、語彙表 number-word にあれば数える（forty minutes）", () => {
    const forty = [token("forty", 0, "NOUN", { Guess: "Yes" }), token("minutes", 6, "NOUN", PLURAL)];
    assert.equal(hasNumeral(forty), false);
    assert.equal(hasNumeral(forty, NUMBER_WORDS), true);
    assert.equal(hasNumeral([token("Fifteen", 0, "ADJ"), token("hours", 8, "NOUN", PLURAL)], NUMBER_WORDS), true);
  });

  it("語彙表の語でも、後ろが複数形の名詞でなければ数えない（twenty of them）", () => {
    assert.equal(hasNumeral([token("twenty", 0, "NOUN"), token("of", 7, "ADP")], NUMBER_WORDS), false);
  });

  it("ハイフンでつないだ数（forty-five minutes）は数える。前の語が数の語でなければ部品のまま", () => {
    const fortyFive = [token("forty", 0, "NOUN"), token("-", 5, "X"), token("five", 6, "NUM"), token("minutes", 11, "NOUN", PLURAL)];
    assert.equal(hasNumeral(fortyFive, NUMBER_WORDS), true);
    const oneOnOne = [
      token("one", 0, "NUM"),
      token("-", 3, "X"),
      token("on", 4, "ADP"),
      token("-", 6, "X"),
      token("one", 7, "NUM"),
      token("meetings", 11, "NOUN", PLURAL),
    ];
    assert.equal(hasNumeral(oneOnOne, NUMBER_WORDS), false);
  });
});

describe("startsWithin", () => {
  const section = { start: 10, end: 20 };

  it("節の中で始まるものがあれば真", () => {
    assert.equal(startsWithin(section, [{ start: 10, end: 12 }]), true);
    assert.equal(startsWithin(section, [{ start: 19, end: 30 }]), true);
  });

  it("節の外、終わりちょうどから始まるものは数えない", () => {
    assert.equal(startsWithin(section, [{ start: 0, end: 12 }]), false);
    assert.equal(startsWithin(section, [{ start: 20, end: 25 }]), false);
    assert.equal(startsWithin(section, []), false);
  });
});

describe("evidenceSpans", () => {
  const node = (kind: StructureNode["kind"], start: number, children: readonly StructureNode[] = []): StructureNode => ({
    kind,
    address: "",
    span: { start, end: start + 1 },
    line: 1,
    attrs: {},
    children,
  });

  it("参照・数量・日付を、深い所からも集める", () => {
    const tree = node("doc", 0, [node("section", 1, [node("reference", 2), node("quantity", 3)]), node("date", 4)]);
    assert.deepEqual(
      evidenceSpans(tree).map((span) => span.start),
      [2, 3, 4],
    );
  });

  it("定義・義務・節そのものは具体物ではない", () => {
    const tree = node("doc", 0, [node("definition", 1), node("obligation", 2), node("section", 3), node("article", 4)]);
    assert.deepEqual(evidenceSpans(tree), []);
  });

  it("木が無ければ空", () => {
    assert.deepEqual(evidenceSpans(undefined), []);
  });
});

describe("concrete-evidence-density: リンク", () => {
  it("valid: 相対パス・ページ内・mailto のリンクは、読み手が辿れる出典", () => {
    [
      "See the [guide](/handbook/meetings/). We act on it. We keep it.",
      "See [results](#results). We act on it. We keep it.",
      "Write to [us](mailto:team@example.org). We answer. We care.",
    ].forEach((last) => assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN, last));
  });

  it("valid: 参照の形のリンク（[text][ref]）も数える", () => {
    const last = "See the [guide][g]. We act on it. We keep it.\n\n[g]: /handbook/meetings/";
    assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN);
  });

  it("valid: 日本語の文書でも同じ", () => {
    assert.deepEqual(flaggedIn(japaneseWith("詳しくは[手引き](./guide.md)を見てください。理念を語ります。姿勢を示します。"), ja), OTHERS_JA);
  });

  it("invalid: 画像はリンクではない", () => {
    assert.ok(flaggedIn(englishWith("![A photo](/images/team.jpg)\n\nWe value openness. We believe in trust. We act with care."), en).includes("Last"));
  });

  it("invalid: 見出しの中のリンクは節の本文ではない", () => {
    const source = `# Values\n\n## Openness\n\n${ABSTRACT_EN}\n\n## Trust\n\n${ABSTRACT_EN}\n\n## [Last](/x/)\n\n${ABSTRACT_EN}`;
    assert.equal(flaggedIn(source, en).length, 3);
  });

  it("invalid: 角括弧で囲んだだけの語はリンクではない", () => {
    assert.ok(flaggedIn(englishWith("We say [draft] often. We believe in trust. We act with care."), en).includes("Last"));
  });
});

describe("concrete-evidence-density: 英語の数の語", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
    await ja.prepare?.({ pos: true });
  });

  it("valid: 綴りで書いた数が複数形の名詞を数えていれば具体的な数", () => {
    [
      "The break lasted five minutes. We value openness. We act with care.",
      "It spans more than two days. We value openness. We act with care.",
      "For forty minutes or so, I was thinking about nothing else. We value openness. We act with care.",
      "It took twenty-five years to build. We value openness. We act with care.",
    ].forEach((last) => assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN, last));
  });

  it("invalid: one of・two-way・one-on-one は量ではない", () => {
    [
      "One of the things we value is openness. We believe in trust. We act with care.",
      "We make two-way door decisions. We believe in trust. We act with care.",
      "We hold one-on-one meetings. We believe in trust. We act with care.",
    ].forEach((last) => assert.ok(flaggedIn(englishWith(last), en).includes("Last"), last));
  });

  it("日本語は変わらない。漢数字は今までどおり数える", () => {
    assert.deepEqual(flaggedIn(japaneseWith("期間は三日間です。理念を語ります。姿勢を示します。"), ja), OTHERS_JA);
    assert.ok(flaggedIn(japaneseWith(ABSTRACT_JA), ja).includes("最後"));
  });
});

describe("concrete-evidence-density: 構造の木が読んだ参照", () => {
  it("valid: 数字の無い番地への参照（Section VI）は、確かめに行ける具体物", () => {
    const last = "Reviews are sent to the investigator. See Section VI for the details. We act with care.";
    assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN);
  });

  it("invalid: 参照の無い節は、今までどおり指摘する", () => {
    assert.ok(flaggedIn(englishWith(ABSTRACT_EN), en).includes("Last"));
  });
});

describe("concrete-evidence-density: 文字で区切った索引（用語集）", () => {
  const ACCOUNT_EN = "The right to use a system. It is tied to a user. A user may hold several.";
  const BACKUP_EN = "A copy kept apart from the original. It is used to restore lost data. It is made on a schedule.";
  const ACCOUNT_JA = "システムを使う権利のこと。利用者ごとに与えられます。複数持つこともあります。";
  const BACKUP_JA = "元とは別に保管する写しのこと。失ったデータを戻すのに使います。定期的に作ります。";

  const glossaryEn = (intro = ""): string =>
    `# Glossary\n\n${intro}## A\n\n### Account\n\n${ACCOUNT_EN}\n\n### Access log\n\n${ACCOUNT_EN}\n\n## B\n\n### Backup\n\n${BACKUP_EN}\n\n#### Offsite copies\n\n${BACKUP_EN}\n`;

  const findingIn = (source: string): Finding | undefined =>
    runRules(buildDocument("t.md", source, en), loadRules(en.id), { [RULE]: "strict" }, true, "business/report").findings.find(
      (candidate) => candidate.rule === RULE,
    );

  it("valid: 1 文字の見出しで区切った項目は、定義であって主張ではない", () => {
    assert.deepEqual(flaggedIn(glossaryEn(), en), []);
  });

  it("valid: 日本語の用語集（あ・い）でも同じ", () => {
    const source = `# 用語集\n\n## あ\n\n### アカウント\n\n${ACCOUNT_JA}\n\n### アクセスログ\n\n${ACCOUNT_JA}\n\n## い\n\n### インフラ\n\n${BACKUP_JA}\n`;
    assert.deepEqual(flaggedIn(source, ja), []);
  });

  it("valid: 小文字の区切り（a, b）も文字の順に並べば索引", () => {
    const source = `# Glossary\n\n## a\n\n### Account\n\n${ACCOUNT_EN}\n\n## B\n\n### Backup\n\n${BACKUP_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), []);
  });

  it("invalid: 索引の外の節（前書き・索引の後の節）は、今までどおり指摘する", () => {
    const intro = `## About this glossary\n\n${ABSTRACT_EN}\n\n`;
    assert.deepEqual(flaggedIn(glossaryEn(intro), en), ["About this glossary"]);
    const after = `${glossaryEn()}\n## Suggest a change\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(after, en), ["Suggest a change"]);
  });

  it("invalid: 索引の項目は分母にも数えない", () => {
    assert.equal(findingIn(glossaryEn(`## About this glossary\n\n${ABSTRACT_EN}\n\n`))?.values["total"], 1);
  });

  it("invalid: FAQ の答えに具体物が無ければ指摘する", () => {
    const source = `# FAQ\n\n## How do I apply?\n\n${ABSTRACT_EN}\n\n## Who can apply?\n\n${ABSTRACT_EN}\n\n## What happens next?\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["How do I apply?", "Who can apply?", "What happens next?"]);
  });

  it("invalid: 語だけの見出しが並ぶ語り（Kindness, No ego）は索引ではない", () => {
    const source = `# Values\n\n## Kindness\n\n${ABSTRACT_EN}\n\n## No ego\n\n${ABSTRACT_EN}\n\n## Trust\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Kindness", "No ego", "Trust"]);
  });

  it("invalid: 1 文字の見出しが 1 つだけなら索引と読まない", () => {
    const source = `# Plans\n\n## A\n\n### Account\n\n${ABSTRACT_EN}\n\n### Access\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Account", "Access"]);
  });

  it("invalid: 区切りが文字の順に並ばなければ索引と読まない", () => {
    const source = `# Plans\n\n## B\n\n### Backup\n\n${ABSTRACT_EN}\n\n## A\n\n### Account\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Backup", "Account"]);
  });

  it("invalid: 同じ文字の区切りが繰り返すなら索引と読まない", () => {
    const source = `# Plans\n\n## A\n\n### Account\n\n${ABSTRACT_EN}\n\n## A\n\n### Access\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Account", "Access"]);
  });

  it("invalid: 本文を持つ 1 文字の見出し（案 A・案 B）は区切りではない", () => {
    const source = `# Plans\n\n## A\n\nWe start small.\n\n### Account\n\n${ABSTRACT_EN}\n\n## B\n\nWe start big.\n\n### Backup\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Account", "Backup"]);
  });

  it("invalid: 1 文字の見出しで束ねた語り（A の下に Kindness）は、見出し語が文字に従わないので索引ではない", () => {
    const source = `# Values\n\n## A\n\n### Kindness\n\n${ABSTRACT_EN}\n\n## B\n\n### No ego\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Kindness", "No ego"]);
  });

  it("valid: 見出し語の過半が区切りの文字で始まればよい（漢字の語・the で始まる語が混ざる）", () => {
    const japanese = `# 用語集\n\n## あ\n\n### アカウント\n\n${ACCOUNT_JA}\n\n### 暗号化\n\n${ACCOUNT_JA}\n\n## い\n\n### インフラ\n\n${BACKUP_JA}\n`;
    assert.deepEqual(flaggedIn(japanese, ja), []);
    const english = `# Glossary\n\n## A\n\n### Account\n\n${ACCOUNT_EN}\n\n### the academy\n\n${ACCOUNT_EN}\n\n## B\n\n### Backup\n\n${BACKUP_EN}\n`;
    assert.deepEqual(flaggedIn(english, en), []);
  });

  it("invalid: 語の見出しで束ね、小見出しが同じ文字で始まるだけ（Accounts の下に Account setup）は索引ではない", () => {
    const source = `# Help\n\n## Accounts\n\n### Account setup\n\n${ABSTRACT_EN}\n\n## Billing\n\n### Billing cycle\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Account setup", "Billing cycle"]);
  });

  it("invalid: 別の親の下にある A と B は 1 つの索引ではない", () => {
    const source = `# Report\n\n## First area\n\n### A\n\n#### Account setup\n\n${ABSTRACT_EN}\n\n## Second area\n\n### B\n\n#### Billing cycle\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Account setup", "Billing cycle"]);
  });

  it("valid: 索引が 2 つあっても、それぞれ索引と読む", () => {
    const index = `### A\n\n#### Account\n\n${ACCOUNT_EN}\n\n### B\n\n#### Backup\n\n${BACKUP_EN}\n\n`;
    assert.deepEqual(flaggedIn(`# Glossaries\n\n## Accounting\n\n${index}## Storage\n\n${index}`, en), []);
  });

  it("valid: 見出し語の下の小見出しは、区切りの文字で始まらなくてよい", () => {
    const source = `# Glossary\n\n## A\n\n### Account\n\n${ACCOUNT_EN}\n\n#### Kindness\n\n${ACCOUNT_EN}\n\n#### Openness\n\n${ACCOUNT_EN}\n\n## B\n\n### Backup\n\n${BACKUP_EN}\n\n#### Trust\n\n${BACKUP_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), []);
  });

  it("invalid: 見出し語の半分が区切りの文字で始まらなければ索引ではない", () => {
    const source = `# Glossary\n\n## A\n\n### Account\n\n${ABSTRACT_EN}\n\n### Kindness\n\n${ABSTRACT_EN}\n\n## B\n\n### Backup\n\n${ABSTRACT_EN}\n\n### No ego\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Account", "Kindness", "Backup", "No ego"]);
  });

  it("valid: 濁点を分けて書いた区切り（か + ゛）も 1 文字", () => {
    const source = `# 用語集\n\n## あ\n\n### アカウント\n\n${ACCOUNT_JA}\n\n## \u304b\u3099\n\n### ガード\n\n${BACKUP_JA}\n`;
    assert.deepEqual(flaggedIn(source, ja), []);
  });

  it("invalid: 数字 1 文字の見出し（1）は文字の区切りではない", () => {
    const source = `# Plans\n\n## 1\n\n### 2020\n\n${ABSTRACT_EN}\n\n## A\n\n### Account\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["2020", "Account"]);
  });

  it("invalid: 区切りと同じ深さの見出しで索引は閉じる", () => {
    const source = `${glossaryEn()}\n## Notes\n\n### Openness\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), ["Openness"]);
  });
});

describe("indexLetterOf", () => {
  it("最初の文字を、索引で引く形にする", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["Account", "A"],
      ["account", "A"],
      ["the Earth", "T"],
      ["“bold”", "B"],
      ["24 hour clock", "H"],
      ["École", "E"],
      ["アカウント", "あ"],
      ["ガード", "か"],
      ["\u304b\u3099", "か"],
      ["暗号化", "暗"],
    ];
    cases.forEach(([heading, letter]) => assert.equal(indexLetterOf(heading), letter, heading));
  });

  it("文字が無ければ空", () => {
    assert.equal(indexLetterOf(""), "");
    assert.equal(indexLetterOf("2026"), "");
  });
});

const ADVICE: AdviceWords = { openers: ["please", "never", "do not"], endings: ["ください", "ましょう"] };
const sentence = (text: string, tokens?: readonly Token[]): { text: string; tokens?: readonly Token[] } => ({
  text,
  ...(tokens === undefined ? {} : { tokens }),
});

describe("isClaim", () => {
  it("問いは主張ではない（? と ？、閉じ括弧の内側も）", () => {
    ["Which tasks should require human review?", "What is it?”", "マルウェアはどこから来るの？", "（何を確認しますか？）", "【何を確認しますか？】"].forEach(
      (text) => assert.equal(isClaim(sentence(text), "en", ADVICE), false, text),
    );
  });

  it("語彙表の書き出しや文末で、読み手にすることを伝える文は主張ではない", () => {
    ["Never use a gas stovetop to heat your home.", "Please submit your comments only once.", "Do not use a gas stove."].forEach((text) =>
      assert.equal(isClaim(sentence(text), "en", ADVICE), false, text),
    );
    ["怪しいリンクは開かないでください。", "正しいURLからアクセスしましょう。"].forEach((text) =>
      assert.equal(isClaim(sentence(text), "ja", ADVICE), false, text),
    );
  });

  const verb = (surface: string, start: number, lemma: string, features?: Readonly<Record<string, string>>): Token => ({
    ...token(surface, start, "VERB", features),
    lemma,
  });
  const ALSO_VERB = { AlsoVerb: "Yes" };

  it("原形の動詞で始まる英語の文は指示（名詞と読まれた、動詞にもなる語も）", () => {
    const keep = [verb("Keep", 0, "keep"), token("freezers", 5, "NOUN", PLURAL), verb("closed", 14, "close"), token(".", 20, "PUNCT")];
    assert.equal(isClaim(sentence("Keep freezers closed.", keep), "en", ADVICE), false);
    const use = [token("Use", 0, "NOUN", ALSO_VERB), token("a", 4, "DET"), token("generator", 6, "NOUN"), token(".", 15, "PUNCT")];
    assert.equal(isClaim(sentence("Use a generator.", use), "en", ADVICE), false);
  });

  it("valid: 動詞にもなる名詞でも、主語・複数形・見出し語・-ing 形は指示ではない", () => {
    const cases: readonly (readonly [string, readonly Token[]])[] = [
      ["Power may return.", [token("Power", 0, "NOUN", ALSO_VERB), token("may", 6, "AUX"), verb("return", 10, "return"), token(".", 16, "PUNCT")]],
      [
        "Issues for the board.",
        [token("Issues", 0, "NOUN", { ...ALSO_VERB, ...PLURAL }), token("for", 7, "ADP"), token("the", 11, "DET"), token("board", 15, "NOUN")],
      ],
      ["Release: none.", [token("Release", 0, "NOUN", ALSO_VERB), token(":", 7, "PUNCT"), token("none", 9, "PRON"), token(".", 13, "PUNCT")]],
      [
        "Using an oven can increase the risk.",
        [verb("Using", 0, "use", { VerbForm: "Ger" }), token("an", 6, "DET"), token("oven", 9, "NOUN"), token("can", 14, "AUX")],
      ],
    ];
    cases.forEach(([text, tokens]) => assert.equal(isClaim(sentence(text, tokens), "en", ADVICE), true, text));
  });

  it("valid: 述べる文は主張のまま（問いの語や依頼の語が途中にあっても）", () => {
    [
      "Our help desk got much better.",
      "The team asked why it failed.",
      "Customers never complained.",
      "Pleased customers wrote back.",
      "The question mark? is part of the name here.",
    ].forEach((text) => assert.equal(isClaim(sentence(text), "en", ADVICE), true, text));
    ["お客様からの評判も上々です。", "ご確認くださいという依頼が増えました。"].forEach((text) =>
      assert.equal(isClaim(sentence(text), "ja", ADVICE), true, text),
    );
  });

  it("日本語の文は、品詞が動詞で始まっても指示に読まない", () => {
    const tokens = [token("メール", 0, "NOUN"), token("に", 3, "ADP"), token("注意", 4, "NOUN"), token("する", 6, "VERB")];
    assert.equal(isClaim(sentence("メールに注意する。", tokens), "ja", ADVICE), true);
  });

  it("空の文や品詞の無い文は、主張として数える", () => {
    assert.equal(isClaim(sentence(""), "en", ADVICE), true);
    assert.equal(isClaim(sentence("Revenue grew.", []), "en", ADVICE), true);
    assert.equal(isClaim(sentence("Never mind."), "en", { openers: [], endings: [] }), true);
  });
});

describe("isLabelOnly", () => {
  it("項目の番号だけの文（a. (1) iv. 2)）", () => {
    ["a.", "(1)", "（2）", "iv.", "2)", "12.", "B."].forEach((text) => assert.equal(isLabelOnly({ text }), true, text));
  });

  it("valid: 短い語や文は番号ではない（API. Yes. はい。 Why?）", () => {
    ["API.", "Yes.", "はい。", "Why?", "", "a", "(abc)"].forEach((text) => assert.equal(isLabelOnly({ text }), false, text));
  });
});

describe("concrete-evidence-density: 問いと指示の節", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
    await ja.prepare?.({ pos: true });
  });

  it("valid: 問いを並べた節（情報提供の依頼）は見ない", () => {
    // Federal Register 2026-16371（NIST の RFI、パブリックドメイン）から。
    const last = [
      "Which tasks are most appropriate for AI-enabled automation?",
      "Which tasks should require human review?",
      "What other actions could NIST take to improve vulnerability management processes?",
    ].join(" ");
    assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN);
  });

  it("valid: 指示を並べた節（安全の手引き）は見ない", () => {
    // Ready.gov「Power Outages」（FEMA、パブリックドメイン）から。
    const last = [
      "Take an inventory of the items you need that rely on electricity.",
      "Have flashlights for every household member.",
      "Never use a gas stovetop or oven to heat your home.",
      "Keep freezers and refrigerators closed.",
    ].join(" ");
    assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN);
  });

  it("valid: 前置き（If 〜, / In the evening,）の後ろが動詞で始まる文も指示", () => {
    const last = [
      "If you cannot move your desk, close the curtains behind you.",
      "In the evening, put a lamp behind your laptop.",
      "If you need help, contact the front desk.",
      "Lamps are cheap.",
    ].join(" ");
    assert.deepEqual(flaggedIn(englishWith(last), en), OTHERS_EN);
  });

  it("invalid: 前置きの後ろに主語がある文、be が続く文は述べる文のまま", () => {
    const last = [
      "In the evening, the office gets quiet.",
      "As a result, close cooperation is needed.",
      "If you need help, the front desk answers.",
      "Lamps are cheap.",
    ].join(" ");
    assert.ok(flaggedIn(englishWith(last), en).includes("Last"));
  });

  it("valid: 日本語でも、〜ましょう・〜ください で終わる節は見ない", () => {
    const last = "正しいアドレスからアクセスしましょう。怪しいメールは開かないでください。パスワードを使い回さないようにしましょう。";
    assert.deepEqual(flaggedIn(japaneseWith(last), ja), OTHERS_JA);
  });

  it("invalid: 主張が 3 つあれば、問いや指示が混ざっていても指摘する", () => {
    assert.ok(flaggedIn(englishWith(`${ABSTRACT_EN} Why does this matter? Keep it in mind.`), en).includes("Last"));
    assert.ok(flaggedIn(japaneseWith(`${ABSTRACT_JA}なぜでしょう？覚えておきましょう。`), ja).includes("最後"));
  });

  it("invalid: 数字の無い報告の節は、今までどおり指摘する", () => {
    const last = "Our help desk got much better. Customers are pleased with it. The team feels less pressure too.";
    assert.ok(flaggedIn(englishWith(last), en).includes("Last"));
  });
});

describe("concrete-evidence-density: minutes record opinions", () => {
  const ranIn = (genre: string): number =>
    runRules(buildDocument("t.md", japaneseWith(ABSTRACT_JA), ja), loadRules("ja"), {}, true, genre).findings.filter((finding) => finding.rule === RULE).length;

  it("does not run on minutes, whose sections record what members said", () => assert.equal(ranIn("business/meeting-notes"), 0));

  it("still runs on a report", () => assert.ok(ranIn("business/report") > 0));
});

const INTENT: IntentWords = {
  phrases: ["may", "would", "should", "we will", "we'll", "we recommend"],
  endings: ["期待される", "べきである", "ことが重要である"],
};

describe("statesIntent", () => {
  it("見込み・すべきこと・書き手の予定を述べる文", () => {
    [
      "Team members may continue using spreadsheets.",
      "We will set a clear cutover date.",
      "We’ll migrate only active projects.",
      "We recommend a pilot.",
    ].forEach((text) => assert.equal(statesIntent({ text }, INTENT), true, text));
    ["栄養教諭の積極的な参画が期待される。", "専門学校も指定を受けられるようにすべきである。", "家庭と連携することが重要である。"].forEach((text) =>
      assert.equal(statesIntent({ text }, INTENT), true, text),
    );
  });

  it("valid: 事実を述べる文は意図ではない（語の一部、三人称の will、「が重要です」）", () => {
    ["Changes are visible to everyone.", "This will save time.", "Mayors met in May.", "The willow grew.", "The team swould not."].forEach((text) =>
      assert.equal(statesIntent({ text }, INTENT), false, text),
    );
    ["連携が重要です。", "期待されるほどではなかった。", ""].forEach((text) => assert.equal(statesIntent({ text }, INTENT), false, text));
  });
});

describe("isListEntry", () => {
  const LIST = [{ start: 10, end: 50 }];
  const at = (start: number, text: string, listItem?: true) => ({ span: { start, end: start + text.length }, text, ...(listItem ? { listItem } : {}) });

  it("箇条書きの中の、句点で閉じない項目（閉じ括弧・空白の内側も見る）", () => {
    assert.equal(isListEntry(at(10, "organisational structure"), LIST), true);
    assert.equal(isListEntry(at(20, "校長（議長） \n"), LIST), true);
    assert.equal(isListEntry(at(0, "校長"), []), false);
    assert.equal(isListEntry(at(0, "校長", true), []), true);
  });

  it("valid: 句点で閉じた項目、箇条書きの外の行、空の文は項目ではない", () => {
    assert.equal(isListEntry(at(10, "Changes are visible to everyone."), LIST), false);
    assert.equal(isListEntry(at(10, "方針を確認する。」"), LIST), false);
    assert.equal(isListEntry(at(50, "organisational structure"), LIST), false);
    assert.equal(isListEntry(at(60, ""), LIST), false);
  });
});

describe("isNavigationLine / isConditionHeading", () => {
  it("文全体が案内の語なら案内（句点・大文字小文字は問わない）", () => {
    assert.equal(isNavigationLine({ text: "ページの先頭です。" }, ["ページの先頭です", "本文"]), true);
    assert.equal(isNavigationLine({ text: " 本文 " }, ["ページの先頭です", "本文"]), true);
    assert.equal(isNavigationLine({ text: "Skip to main content." }, ["skip to main content"]), true);
  });

  it("valid: 案内の語を含むだけの文は本文", () => {
    assert.equal(isNavigationLine({ text: "本文を読んでください。" }, ["本文"]), false);
    assert.equal(isNavigationLine({ text: "" }, []), false);
  });

  it("見出し全体が条件の語なら条件の節（末尾のコロンは問わない）", () => {
    assert.equal(isConditionHeading("Requirements", ["requirements"]), true);
    assert.equal(isConditionHeading("Responsibilities:", ["responsibilities"]), true);
    assert.equal(isConditionHeading("応募資格：", ["応募資格"]), true);
  });

  it("valid: 条件の語を含むだけの見出しは条件の節ではない", () => {
    assert.equal(isConditionHeading("Requirements we met last year", ["requirements"]), false);
    assert.equal(isConditionHeading("", ["requirements"]), false);
  });
});

describe("concrete-evidence-density: 条件・提言・案内の節", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
    await ja.prepare?.({ pos: true });
  });

  const withSection = (heading: string, body: string): string =>
    `# Values\n\n## Openness\n\n${ABSTRACT_EN}\n\n## Trust\n\n${ABSTRACT_EN}\n\n## ${heading}\n\n${body}`;

  it("valid: 求人の Requirements / Responsibilities の節は条件の一覧で、見ない", () => {
    const requirements = "- Experience with container images.\n- Extensive Linux experience.\n- Familiar with multi-stage build systems.";
    assert.deepEqual(flaggedIn(withSection("Requirements", requirements), en), OTHERS_EN);
    assert.deepEqual(flaggedIn(withSection("Responsibilities", "- Dependency updates.\n- License management.\n- Access controls and patches."), en), OTHERS_EN);
  });

  it("valid: リスクと対策・提言の節（may, we will, we recommend, would）は見ない", () => {
    const risks =
      "Team members may keep old habits. We will set a clear cutover date. Moving projects takes time. We will move only active ones. A tool may not fit how we work.";
    assert.deepEqual(flaggedIn(withSection("Risks", risks), en), OTHERS_EN);
    const recommendation = "We recommend approving a short rollout. The change would give the team a clearer view. We would be happy to discuss it.";
    assert.deepEqual(flaggedIn(withSection("Recommendation", recommendation), en), OTHERS_EN);
  });

  it("valid: 読み手がこれから通る手順を you will で述べた節（応募の後の流れ）は見ない", () => {
    const steps =
      "Once you apply, you will receive a confirmation by email. The office reviews every application. You'll hear from the hiring team after the review. Selected applicants receive a final notice.";
    assert.deepEqual(flaggedIn(withSection("Next steps", steps), en), OTHERS_EN);
  });

  it("valid: 答申の方針の節（〜が期待される、〜すべきである、〜が必要である）は見ない", () => {
    const policy = "指導の要としての役割を果たしていくことが期待される。家庭との連携を図ることが重要である。地域の協力を得ることが望まれる。";
    assert.deepEqual(flaggedIn(japaneseWith(policy), ja), OTHERS_JA);
  });

  it("valid: 変換で残ったサイトの案内の行は節の文に数えない", () => {
    const source = `ページの先頭です。 メニューを飛ばして本文へ\n\n本文\n\n# 方針\n\n## 公開\n\n${ABSTRACT_JA}\n\n## 信頼\n\n${ABSTRACT_JA}\n`;
    assert.deepEqual(flaggedIn(source, ja), OTHERS_JA);
  });

  it("valid: 句点で閉じない項目を並べた節（確かめる項目の一覧、役割の一覧）は見ない", () => {
    const checklist = "- job description and person specification\n- organisational structure\n- statement of role impact";
    assert.deepEqual(flaggedIn(withSection("Influence and impact of role:", checklist), en), OTHERS_EN);
    const roles = "- 基本方針の策定\n- いじめの未然防止\n- 教職員の校内研修";
    assert.deepEqual(flaggedIn(japaneseWith(roles), ja), OTHERS_JA);
  });

  it("invalid: 句点で閉じた項目は文なので、一覧の項目でも主張に数える", () => {
    const roles = "- 基本方針を策定した。\n- いじめの未然防止が進んだ。\n- 教職員の校内研修が充実した。";
    assert.ok(flaggedIn(japaneseWith(roles), ja).includes("最後"));
  });

  it("invalid: 項目の前置きの文があっても、主張が過半なら指摘する", () => {
    const body = "Our help desk got much better. Customers are pleased with it. The team feels less pressure too.\n\n- faster replies";
    assert.ok(flaggedIn(withSection("Results", body), en).includes("Results"));
  });

  it("invalid: 主張を並べた利点の節は、箇条書きでも今までどおり指摘する", () => {
    const benefits =
      "- **Up-to-date status:** Changes are visible to everyone at once.\n- **Clear accountability:** Every task has a single owner.\n- **Better planning:** Timeline views make conflicts easy to spot.";
    assert.ok(flaggedIn(withSection("Expected Benefits", benefits), en).includes("Expected Benefits"));
  });

  it("invalid: 三人称の will で述べた見込みは主張のまま", () => {
    const forecast = "This will save the team a lot of time. Customers will love the new tool. Morale will rise.";
    assert.ok(flaggedIn(withSection("Outlook", forecast), en).includes("Outlook"));
  });

  it("invalid: 「〜が重要です」で終わる価値の主張は、今までどおり指摘する", () => {
    const values = "コミュニケーションが重要です。信頼関係が大切です。チームワークが鍵になります。";
    assert.ok(flaggedIn(japaneseWith(values), ja).includes("最後"));
  });

  it("invalid: 条件の語を含むだけの見出しの節は、今までどおり指摘する", () => {
    assert.ok(flaggedIn(withSection("Requirements we met", ABSTRACT_EN), en).includes("Requirements we met"));
  });

  it("invalid: 案内の行を除いた残りが主張なら指摘する", () => {
    const source = `ページの先頭です。\n\n# 方針\n\n## 公開\n\n${ABSTRACT_JA}\n\n## 信頼\n\n${ABSTRACT_JA}\n\n## 最後\n\n本文\n\n${ABSTRACT_JA}\n`;
    assert.deepEqual(flaggedIn(source, ja), ["公開", "信頼", "最後"]);
  });
});

describe("withSubsections / namesAsEvidence", () => {
  const at = (depth: number, start: number, end: number): { depth: number; span: { start: number; end: number } } => ({ depth, span: { start, end } });

  it("節の下の、見出しがより深い節を続く限り含める", () => {
    const parent = at(2, 5, 10);
    const children = [at(3, 10, 15), at(3, 15, 20)];
    const sibling = at(2, 20, 25);
    const sections = [at(0, 0, 5), parent, ...children, sibling];
    assert.deepEqual(withSubsections(sections, parent), [parent, ...children]);
    assert.deepEqual(withSubsections(sections, sibling), [sibling]);
  });

  it("valid: 導入部（深さ 0）は親ではない。文書に無い節はその節だけ", () => {
    const intro = at(0, 0, 5);
    const sections = [intro, at(1, 5, 10)];
    assert.deepEqual(withSubsections(sections, intro), [intro]);
    const stray = at(2, 30, 40);
    assert.deepEqual(withSubsections(sections, stray), [stray]);
  });

  it("半分以上の節に書かれた名前は主題で、具体物に数えない（大文字小文字は問わない）", () => {
    const source = "Acme KubeCon. Acme. ACME. Plain.";
    const sections = [at(1, 0, 14), at(1, 14, 20), at(1, 20, 26), at(1, 26, 33)];
    const kubecon = { start: 5, end: 12 };
    const names = [{ start: 0, end: 4 }, kubecon, { start: 14, end: 18 }, { start: 20, end: 24 }];
    assert.deepEqual(namesAsEvidence(names, source, sections), [kubecon]);
  });

  const titled = (depth: number, heading: string): { depth: number; heading: string } => ({ depth, heading });

  it("三つ以上の親の下に同じ見出しがある節は、親と親の下の節すべてと合わせる", () => {
    const parentA = titled(2, "A");
    const situationA = titled(3, "状況");
    const solutionA = titled(3, "解決策");
    const sections = [titled(1, "手引き"), parentA, situationA, solutionA, titled(2, "B"), titled(3, "状況"), titled(2, "C"), titled(3, "状況")];
    assert.deepEqual(familyWithSlots(sections, situationA), [parentA, situationA, solutionA]);
    assert.deepEqual(familyWithSlots(sections, solutionA), [solutionA]);
  });

  it("valid: 親が無い・導入部が親・見出しが空なら、その節と下の節だけ", () => {
    const intro = { depth: 0, heading: "" };
    const top = titled(1, "状況");
    const blank = titled(2, "");
    assert.deepEqual(familyWithSlots([intro, top, blank], top), [top, blank]);
    assert.deepEqual(familyWithSlots([intro, top, blank, titled(2, ""), titled(2, "")], blank), [blank]);
    const stray = titled(3, "状況");
    assert.deepEqual(familyWithSlots([], stray), [stray]);
  });

  it("valid: 名前が無ければ何も数えない。節の外の名前も数えない", () => {
    assert.deepEqual(namesAsEvidence([], "", [at(1, 0, 1)]), []);
    assert.deepEqual(namesAsEvidence([{ start: 0, end: 4 }], "Acme", []), []);
  });
});

describe("concrete-evidence-density: 名前・ドメイン名・下の節", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
    await ja.prepare?.({ pos: true });
  });

  it("valid: 催しや場所の名前を挙げた節は具体物がある（KubeCon）", () => {
    const named = "Contributors gain time for planning and testing. They can prepare for events like KubeCon. They can also rest.";
    assert.deepEqual(flaggedIn(englishWith(named), en), OTHERS_EN);
  });

  it("valid: 地の文のドメイン名は確かめに行ける具体物（IdentityTheft.gov）", () => {
    const pointer = "If a scammer has your information, go to IdentityTheft.gov. There you see the steps to take. The steps depend on what you lost.";
    assert.deepEqual(flaggedIn(englishWith(pointer), en), OTHERS_EN);
  });

  it("valid: 親の節は下の節と合わせて見る。導入が短くても、下の節に数字があれば指摘しない", () => {
    const source = `${englishWith(ABSTRACT_EN)}\n\n### Detail\n\nThe queue fell from 40 to 12 items.\n`;
    assert.deepEqual(flaggedIn(source, en), OTHERS_EN);
  });

  it("valid: 日本語でも、固有の名前を挙げた節は具体物がある", () => {
    const named = "研修は大阪城ホールで開きます。案内は総務部が送ります。持ち物は筆記用具です。";
    assert.deepEqual(flaggedIn(japaneseWith(named), ja), OTHERS_JA);
  });

  it("invalid: どの節にも出る名前は文書の主題で、具体物に数えない", () => {
    const subject = "Acme values openness. Acme believes in trust. Acme acts with care.";
    const source = `# Values\n\n## Openness\n\n${subject}\n\n## Trust\n\n${subject}\n\n## Last\n\n${subject}`;
    assert.deepEqual(flaggedIn(source, en), ["Openness", "Trust", "Last"]);
  });

  it("invalid: 下の節にも具体物が無い親の節は、今までどおり指摘する", () => {
    const source = `${englishWith(ABSTRACT_EN)}\n\n### Detail\n\n${ABSTRACT_EN}\n`;
    assert.deepEqual(flaggedIn(source, en), [...OTHERS_EN, "Last", "Detail"]);
  });

  /** 項目ごとに「状況」「解決策」の欄を繰り返す手引き。具体物は解決策の欄にだけある。 */
  const slotGuide = (items: readonly string[], solution: string): string =>
    ["# 手引き", ...items.map((item) => `## ${item}\n\n### 状況\n\n${ABSTRACT_JA}\n\n### 解決策\n\n${solution}`)].join("\n\n");
  const CONCRETE_SOLUTION = "週に 1 回、面談を開きます。面談は担当者が開きます。記録は全員が読みます。";

  it("valid: 項目ごとに繰り返す型の欄は、項目の他の欄と合わせて見る（状況の欄に数字が無くても、解決策の欄にあれば指摘しない）", () => {
    assert.deepEqual(flaggedIn(slotGuide(["面談", "歓迎", "共有"], CONCRETE_SOLUTION), ja), []);
  });

  it("invalid: 型の欄でも、項目のどの欄にも具体物が無ければ指摘する", () => {
    assert.deepEqual(flaggedIn(slotGuide(["面談", "歓迎", "共有"], ABSTRACT_JA), ja), ["状況", "解決策", "状況", "解決策", "状況", "解決策"]);
  });

  it("invalid: 同じ見出しが二つの項目にしか無ければ型の欄とは見ず、その節だけで見る", () => {
    assert.deepEqual(flaggedIn(slotGuide(["面談", "歓迎"], CONCRETE_SOLUTION), ja), ["状況", "状況"]);
  });

  it("invalid: 大文字だけの略語と、文頭の大文字の語は名前に数えない（API、Chimneys）", () => {
    const generic = "We read the API notes first. Chimneys need care in winter. We keep the PDF copies safe.";
    assert.ok(flaggedIn(englishWith(generic), en).includes("Last"));
  });

  it("invalid: 略語の点（e.g. i.e.）はドメイン名ではない", () => {
    const abbreviated = "We value openness, e.g. in reviews. We believe in trust, i.e. good faith. We act with care.";
    assert.ok(flaggedIn(englishWith(abbreviated), en).includes("Last"));
  });
});
