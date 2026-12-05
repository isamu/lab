import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { innerLowered, lowerCaseUses, nameBefore, quotedUses } from "../packages/chaff/src/detectors/defined-term-form.ts";
import { extendedAfter, extendedBefore, partOfDefinedTermAt } from "../packages/chaff/src/detectors/term-extension.ts";
import {
  headsKindPhrase,
  insideLongerTerm,
  isInNamingBracket,
  isNamedAsTerm,
  isNarrowedUse,
  isPartitiveUse,
} from "../packages/chaff/src/detectors/ordinary-phrase.ts";
import { isSignatureLine, opensClosingBlock } from "../packages/chaff/src/detectors/name-field.ts";
import { prefixGroupsOf, prefixVariants, variantUses } from "../packages/chaff/src/structure/term-prefix.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { profileFor } from "../packages/chaff/src/profile/for-file.ts";
import { EMPTY } from "../packages/chaff/src/config/load.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { Finding, LanguageAdapter, Token } from "../packages/chaff/src/plugin.ts";

// A contract's defined terms in another form (quoted again, lower case), and a long name used again after its short
// name was defined. Every example is self-written.

/** As the CLI runs it: the genre's profile (a statute's) read with the document. */
const findingsOf = (adapter: LanguageAdapter, rule: string, source: string, genre = "legal/contract"): Finding[] =>
  runRules(
    buildDocument("t.md", source, adapter, undefined, profileFor(EMPTY, "t.md", source, adapter.id, genre)),
    loadRules(adapter.id),
    {},
    false,
    genre,
  ).findings.filter((finding) => finding.rule === rule);

const valuesOf = (adapter: LanguageAdapter, rule: string, source: string, key: string, genre?: string): string[] =>
  findingsOf(adapter, rule, source, genre).map((finding) => `${finding.variant ?? ""} ${String(finding.values[key])}`);

before(async () => {
  await ja.prepare?.({ pos: true });
  await en.prepare?.({ pos: true });
});

const JA_TERMS = ["# 利用規約", "", "第1条\u3000当社は、会議室の予約サービス（以下「本サービス」という。）を提供する。", ""].join("\n");
const EN_TERMS = ["# Terms", "", '1. We provide a room booking service (the "Services").', ""].join("\n");

describe("defined-term-form: a defined term in another form", () => {
  it("reports a Japanese term quoted again after its definition", () => {
    const source = `${JA_TERMS}\n第2条\u3000利用者は、「本サービス」を業務の目的でだけ使う。\n\n第3条\u3000利用者は、本サービスを転売しない。\n`;
    assert.deepEqual(valuesOf(ja, "defined-term-form", source, "term"), ["quoted 本サービス"]);
  });

  it("reports an English term quoted again, and one written in lower case among capitalised uses", () => {
    const quoted = `${EN_TERMS}\n2. You may use the "Services" for business only.\n`;
    assert.deepEqual(valuesOf(en, "defined-term-form", quoted, "term"), ["quoted Services"]);
    assert.deepEqual(quotedUses('a "Services" b', "Service", [3], 0), [3]);
    const lower = `${EN_TERMS}\n2. You may use the Services for business. The Services are provided as is.\n\n3. You must not resell the services.\n`;
    assert.deepEqual(valuesOf(en, "defined-term-form", lower, "term"), ["case Services"]);
    const tie = `${EN_TERMS}\n2. You may install the Services. You must not resell the services.\n`;
    assert.deepEqual(valuesOf(en, "defined-term-form", tie, "term"), ["case Services"]);
    assert.deepEqual(lowerCaseUses("a Services b services", "Services", [2, 13], 0, 2), [13]);
    assert.deepEqual(lowerCaseUses("a Pinecone b support@pinecone.example", "Pinecone", [2, 21], 0, 2), []);
    assert.deepEqual(lowerCaseUses("a Pinecone b https://pinecone.example", "Pinecone", [2, 21], 0, 2), []);
    assert.deepEqual(lowerCaseUses("a Support@Pinecone.example b pinecone", "Pinecone", [10, 29], 0, 2), []);
  });

  it("does not report a lower-case use that is the common form, or a capital at a sentence's start", () => {
    const common = `${EN_TERMS}\n2. Other services and services of others are not covered. The Services are separate.\n`;
    assert.deepEqual(valuesOf(en, "defined-term-form", common, "term"), []);
    const verb = [
      "# Terms",
      "",
      '1. Anything you send us (the "Input") stays yours.',
      "",
      "2. The Input is stored. The Input is deleted on request.",
      "",
      "3. Anything you input is checked.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", verb, "term"), []);
    assert.deepEqual(lowerCaseUses("x. Services y Services. services z", "Services", [3, 14, 24], 0, 2), []);
    assert.deepEqual(lowerCaseUses("a Services b Services c services", "Services", [2, 13, 24], 0, 2), [24]);
    assert.deepEqual(lowerCaseUses("a services b services c Services", "Services", [2, 13, 24], 0, 2), []);
    assert.deepEqual(lowerCaseUses("a services b", "Services", [2], 0, 2), []);
  });

  it("does not count the definition, a use inside the defining sentence, or a second definition", () => {
    const defining = ["# Terms", "", '"Customer" means the party named as "Customer" on the Cover Page.', "", "The Customer pays.", ""].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", defining, "term"), []);
    assert.deepEqual(quotedUses("「甲」とは、甲をいう。", "甲", [1], 0), []);
    assert.deepEqual(quotedUses("x（以下「甲」といいます。）", "甲", [5], 0), []);
    assert.deepEqual(quotedUses("x（以下「甲」といい、", "甲", [5], 0), []);
    assert.deepEqual(quotedUses("x「甲」と書きます。", "甲", [2], 0), [2]);
    assert.deepEqual(quotedUses("x「甲」といいかけた。", "甲", [2], 0), [2]);
    assert.deepEqual(quotedUses('x "Fee" has the meaning in 1.', "Fee", [3], 0), []);
    const inDefinition = [
      "# Terms",
      "",
      '"Services" means the support services we give. The Services include support.',
      "",
      "The Services are remote.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", inDefinition, "term"), []);
  });

  it("does not report a quoted term in a statute, which quotes a term to talk about the term itself", () => {
    const english = [
      "# Regulation",
      "",
      'In this Regulation, "Records Officer" means the person who keeps records.',
      "",
      '"Records Officer" has the same meaning in Part 2.',
      "",
    ];
    assert.deepEqual(findingsOf(en, "defined-term-form", english.join("\n"), "legal/statute"), []);
    const source = `${JA_TERMS}\n第2条\u3000「本サービス」の範囲は、別に定める。\n`;
    assert.deepEqual(findingsOf(ja, "defined-term-form", source, "legal/statute"), []);
  });
});

describe("defined-term-form: a multi-word term written in lower case", () => {
  const REGULATION = ["# Regulation", "", 'In this Regulation, "Records Officer" means the person appointed to manage the records.', ""].join("\n");

  it("reports records officer where Records Officer is defined, in a statute and in a contract", () => {
    const source = `${REGULATION}\nThe Records Officer keeps the records. A record is destroyed with the approval of the records officer.\n`;
    assert.deepEqual(valuesOf(en, "defined-term-form", source, "term", "legal/statute"), ["case Records Officer"]);
    assert.deepEqual(valuesOf(en, "defined-term-form", source, "term"), ["case Records Officer"]);
    assert.equal(innerLowered("Records Officer"), "Records officer");
    assert.equal(innerLowered("Services"), "Services");
    assert.deepEqual(lowerCaseUses("a Records Officer b records officer", "Records Officer", [2, 20], 0, 2), [20]);
    assert.deepEqual(lowerCaseUses("a Records Officer b Records officer", "Records Officer", [2, 20], 0, 2), [20]);
    assert.deepEqual(lowerCaseUses("a records officer b records officer", "Records Officer", [2, 20], 0, 2), []);
  });

  it("does not report the ordinary phrase: after an adjective, from an adjective, or from a possessive", () => {
    const nda = [
      "# Agreement",
      "",
      '"Confidential Information" means non-public information a Party discloses.',
      "",
      "Each Party shall protect the other Party's Confidential Information with the care it uses for its own confidential information.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", nda, "term"), []);
    const terms = [
      "# Terms",
      "",
      'This document (the "Terms of Service") governs the site.',
      "",
      "The Terms of Service apply. Other sites may have additional terms of service.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", terms, "term"), []);
  });
});

describe("defined-term-form: a term written longer with a word of its definition", () => {
  const RULES_JA = [
    "# 文書管理規程",
    "",
    "## 第2条（定義）",
    "",
    "この規程において「管理責任者」とは、各部門の長が指名する文書の管理の責任者をいう。",
    "",
  ].join("\n");

  it("reports 文書管理責任者 where 管理責任者 is defined as 文書の管理の責任者, in a statute and in a contract", () => {
    const source = `${RULES_JA}\n## 第3条（保管）\n\n文書は、文書管理責任者が部門ごとに保管する。\n`;
    assert.deepEqual(valuesOf(ja, "defined-term-form", source, "written", "legal/statute"), ["extended 文書管理責任者"]);
    assert.deepEqual(valuesOf(ja, "defined-term-form", source, "written"), ["extended 文書管理責任者"]);
    assert.equal(extendedBefore("x文書管理責任者が", 3, "管理責任者", "文書の管理の責任者"), "文書管理責任者");
    assert.equal(extendedBefore("x当該文書管理責任者が", 5, "管理責任者", "文書の管理の責任者", ["当該"]), "文書管理責任者");
  });

  it("does not report the term written twice in a row, a run-in heading joined to its text (ライセンス対象物ライセンス対象物の受領者)", () => {
    const definition = "## 第1条 定義\n\n- 「ライセンス対象物」 とは、許諾者が本ライセンスを適用した著作物その他のライセンス対象物をいう。\n\n";
    const source = `${definition}## 第2条 申出\n\n- 許諾者からの申出－ライセンス対象物ライセンス対象物の受領者は、申出を受け取る。\n`;
    assert.deepEqual(valuesOf(ja, "defined-term-form", source, "written"), []);
  });

  it("reports the Application where the Pinecone Notes application is defined as the App", () => {
    const source = [
      "# Terms",
      "",
      'These terms govern the Pinecone Notes application (the "App").',
      "",
      "You may use the App. We are not liable for your use of the Application.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", source, "written"), ["extended Application"]);
    assert.equal(extendedAfter("the Application.", 4, "App", "the Pinecone Notes application (the App)"), "Application");
  });

  it("does not report a longer word that is part of another defined term written there (Sponsored Writer beside Sponsor)", () => {
    const source = [
      "# Terms",
      "",
      "## 1. Definitions.",
      "",
      '"**Sponsor**" means a reader who pays a Sponsored Writer through a Sponsored Writer Account.',
      "",
      '"**Sponsored Writer**" means a writer who receives payments from Sponsors.',
      "",
      "## 2. Payments.",
      "",
      "The Sponsor pays each month. Payments go to the Sponsored Writer Account of each Sponsored Writer.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", source, "written"), []);
    const undefinedLonger = source.replace('"**Sponsored Writer**" means', "A writer is");
    assert.deepEqual(valuesOf(en, "defined-term-form", undefinedLonger, "written"), ["extended Sponsored", "extended Sponsored"]);
    assert.equal(partOfDefinedTermAt("pay the Sponsored Writer.", 8, "Sponsored", ["Sponsor", "Sponsored Writer"]), true);
    assert.equal(partOfDefinedTermAt("x文書管理責任者会議", 1, "文書管理責任者", ["管理責任者", "文書管理責任者会議"]), true);
    assert.equal(partOfDefinedTermAt("x主任文書管理責任者", 3, "文書管理責任者", ["主任文書管理責任者"]), true);
    assert.equal(partOfDefinedTermAt("pay the Sponsored Fund.", 8, "Sponsored", ["Sponsor", "Sponsored Writer"]), false);
    assert.equal(partOfDefinedTermAt("Writer", 0, "Sponsored", ["Sponsored Writer"]), false);
    assert.equal(partOfDefinedTermAt("", 0, "", []), false);
  });

  it("does not read the definition's own marker (以下本契約において同じ) as a word added to the term", () => {
    const source = [
      "# 業務委託契約書",
      "",
      "甲と乙は、次のとおり契約（以下「本契約」という。）を締結する。",
      "",
      "第1条（著作権）",
      "",
      "成果物の著作権（著作権法第27条の権利を含む。以下本契約において同じ。）は、甲に帰属する。",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(ja, "defined-term-form", source, "written"), []);
  });

  it("does not report a pointing word, a short term, the long name, a plural, a lower-case term or another word", () => {
    const pointer = `${RULES_JA}\n## 第3条（保管）\n\n文書は、当該管理責任者が保管する。\n`;
    assert.deepEqual(valuesOf(ja, "defined-term-form", pointer, "written", "legal/statute"), []);
    assert.equal(extendedBefore("x当該管理責任者", 3, "管理責任者", "当該部門の管理責任者", ["当該"]), undefined);
    assert.equal(extendedBefore("x情報提供", 3, "提供", "情報を渡すこと"), undefined);
    assert.equal(extendedBefore("x東京都", 3, "都", "東京都（以下「都」という。）"), undefined);
    assert.equal(extendedBefore("x書管理責任者", 2, "管理責任者", "文書の管理の責任者"), undefined);
    assert.equal(extendedBefore("x最終完全親会社等", 3, "完全親会社等", "最終完全親会社等の定め"), undefined);
    assert.equal(extendedBefore("x文書管理責任者会議", 3, "管理責任者", "文書の管理の責任者"), undefined);
    assert.equal(extendedBefore("x文書管理責任者𠮷", 3, "管理責任者", "文書の管理の責任者"), undefined);
    assert.equal(extendedBefore("x𠮷文書管理責任者", 5, "管理責任者", "𠮷文書の管理の責任者"), "𠮷文書管理責任者");
    const redefined = [
      "# Terms",
      "",
      'These terms govern the Pinecone Notes application (the "App").',
      "",
      'In this section, the Application (the "App") means the application module.',
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", redefined, "written"), []);
    assert.equal(extendedAfter("the Boxes.", 4, "Box", "a Box of boxes"), undefined);
    assert.equal(extendedAfter("was controlled", 4, "control", "control means controlled"), undefined);
    assert.equal(extendedAfter("the Apple", 4, "App", "the Pinecone Notes application"), undefined);
    assert.equal(extendedAfter("the Application", 4, "App", "the Pinecone Notes app"), undefined);
    assert.equal(extendedAfter("WebApplication", 3, "App", "an application"), undefined);
    assert.equal(extendedAfter("", 0, "", ""), undefined);
    assert.equal(extendedBefore("", 0, "", ""), undefined);
  });
});

describe("defined-term-form: a Japanese term written with its other prefix (本・本件)", () => {
  const CONTRACT = ["# 業務委託契約書", "", "第1条\u3000甲は、乙に対し、ウェブサイトの保守の業務（以下「本業務」という。）を委託する。", ""].join("\n");

  it("reports 本件業務 where 本業務 is defined, and 本物品 where 本件物品 is", () => {
    assert.deepEqual(valuesOf(ja, "defined-term-form", `${CONTRACT}\n第2条\u3000乙は、本件業務の一部を再委託できる。\n`, "written"), ["prefix 本件業務"]);
    const goods = [
      "# 売買契約書",
      "",
      "第1条\u3000甲は、木製家具（以下「本件物品」という。）を乙に売り渡す。",
      "",
      "第2条\u3000本物品の代金は、別表のとおりとする。",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(ja, "defined-term-form", goods, "written"), ["prefix 本物品"]);
  });

  it("does not report the defined form, a form defined too, a longer word, or a use before the definition", () => {
    assert.deepEqual(valuesOf(ja, "defined-term-form", `${CONTRACT}\n第2条\u3000乙は、本業務の一部を再委託できる。\n`, "written"), []);
    const both = `${CONTRACT}\n第2条\u3000乙は、追加の作業（以下「本件業務」という。）を行う。\n\n第3条\u3000本件業務の対価は別に定める。\n`;
    assert.deepEqual(valuesOf(ja, "defined-term-form", both, "written"), []);
    const sample = [
      "# 売買契約書",
      "",
      "第1条\u3000甲は、木製家具（以下「本件物品」という。）を乙に売り渡す。",
      "",
      "第2条\u3000甲は、見本物品を乙に渡す。",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(ja, "defined-term-form", sample, "written"), []);
    const compound = [
      "# 業務委託契約書",
      "",
      "第1条\u3000甲は、保守業務（以下「本件業務」という。）を乙に委託する。",
      "",
      "第2条\u3000本業務委託契約に基づき、乙は成果物を納入する。",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(ja, "defined-term-form", compound, "written"), []);
    const before = ["# 業務委託契約書", "", "本件業務について定める。", "", "第1条\u3000甲は、保守の業務（以下「本業務」という。）を乙に委託する。", ""].join(
      "\n",
    );
    assert.deepEqual(valuesOf(ja, "defined-term-form", before, "written"), []);
  });
});

describe("prefixVariants, prefixGroupsOf and variantUses", () => {
  const groups = [["本", "本件"]];

  it("gives the other prefixes of the term's group, the longest prefix first", () => {
    assert.deepEqual(prefixVariants("本業務", groups), ["本件業務"]);
    assert.deepEqual(prefixVariants("本件物品", groups), ["本物品"]);
  });

  it("gives nothing for a term that is the prefix alone, has no prefix, or with no group", () => {
    assert.deepEqual(prefixVariants("本", groups), []);
    assert.deepEqual(prefixVariants("本件人", groups), []);
    assert.deepEqual(prefixVariants("秘密情報", groups), []);
    assert.deepEqual(prefixVariants("本業務", []), []);
    assert.deepEqual(prefixVariants("", groups), []);
  });

  it("groups lexicon entries by group, leaving out entries with none, empty patterns and groups of one", () => {
    assert.deepEqual(
      prefixGroupsOf([
        { pattern: "本", group: "this" },
        { pattern: "本件", group: "this" },
        { pattern: "当該" },
        { pattern: "", group: "this" },
        { pattern: "x", group: "alone" },
      ]),
      [["本", "本件"]],
    );
    assert.deepEqual(prefixGroupsOf([]), []);
  });

  it("finds a variant after the definition, not inside a longer word on either side nor at a defined term's start", () => {
    const source = "本件業務と見本件業務と本件業務規程";
    const texts = [{ start: 0, text: source }];
    assert.deepEqual(variantUses(source, texts, "本件業務", -1, []), [0]);
    assert.deepEqual(variantUses(source, texts, "本件業務", 0, []), []);
    assert.deepEqual(variantUses("本件業務の本件業務", [{ start: 0, text: "本件業務の本件業務" }], "本件業務", -1, ["本件業務の"]), [5]);
    assert.deepEqual(variantUses(source, [], "本件業務", -1, []), []);
  });
});

describe("defined-name-repeated: a long name used again after its short name", () => {
  const tokensOf = (adapter: LanguageAdapter, text: string) => adapter.segment(text).sentences[0];

  it("reads the name right before the definition's bracket", () => {
    const text = "株式会社みなと製作所（以下「甲」という。）と北浜商事株式会社（以下「乙」という。）は契約する。";
    const sentence = tokensOf(ja, text);
    assert.ok(sentence !== undefined);
    assert.equal(nameBefore(sentence, text.indexOf("（")), "株式会社みなと製作所");
    assert.equal(nameBefore(sentence, text.indexOf("（", text.indexOf("北浜"))), "北浜商事株式会社");
  });

  it("does not read a name narrowed by the words before it, or a short one", () => {
    const narrowed = "妊娠中の女性従業員（以下「妊産婦」という。）は休める。";
    const sentence = tokensOf(ja, narrowed);
    assert.ok(sentence !== undefined);
    assert.equal(nameBefore(sentence, narrowed.indexOf("（")), undefined);
    const english = 'You may test the Beta Preview (the "Purpose") only.';
    const englishSentence = tokensOf(en, english);
    assert.ok(englishSentence !== undefined);
    assert.equal(nameBefore(englishSentence, english.indexOf("(")), undefined);
  });

  const JA_PARTIES = [
    "# 業務委託契約書",
    "",
    "株式会社みなと製作所（以下「甲」という。）と北浜商事株式会社（以下「乙」という。）は、次のとおり契約を結ぶ。",
    "",
  ].join("\n");

  it("reports the long name used again, in both languages", () => {
    const source = `${JA_PARTIES}\n第1条\u3000乙は、株式会社みなと製作所の会議室の予約を代わりに行う。\n`;
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", source, "term"), ["name 甲"]);
    const english = [
      "# Agreement",
      "",
      'This agreement is between Harbour Works Ltd (the "Supplier") and North Trading Inc (the "Customer").',
      "",
      "1. The Customer pays Harbour Works Ltd within thirty days.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-name-repeated", english, "term"), ["name Supplier"]);
  });

  it("reads the second party after and, with or without a comma, as its own name", () => {
    const opening = 'This agreement is made between Brookside Medical Centre (the "Client") and Harbour Works Ltd (the "Supplier").';
    const sentence = tokensOf(en, opening);
    assert.ok(sentence !== undefined);
    assert.equal(nameBefore(sentence, opening.lastIndexOf("("), ["and"]), "Harbour Works Ltd");
    const comma = 'This agreement is made between Brookside Medical Centre ("Client"), and Harbour Works Ltd ("Supplier").';
    const commaSentence = tokensOf(en, comma);
    assert.ok(commaSentence !== undefined);
    assert.equal(nameBefore(commaSentence, comma.lastIndexOf("("), ["and"]), "Harbour Works Ltd");
    const source = ["# Agreement", "", opening, "", "1. Harbour Works Ltd shall send an invoice every month.", ""].join("\n");
    assert.deepEqual(valuesOf(en, "defined-name-repeated", source, "term"), ["name Supplier"]);
  });

  it("does not read the last item of a list the definition names together (書面または電磁的記録（以下「書面等」）)", () => {
    const pair = "開示者の書面または電磁的記録（以下「書面等」という。）による承諾を得る。";
    const sentence = tokensOf(ja, pair);
    assert.ok(sentence !== undefined);
    assert.equal(nameBefore(sentence, pair.indexOf("（"), ["または"]), undefined);
    assert.equal(nameBefore(sentence, pair.indexOf("（")), "電磁的記録");
    const source = ["# 秘密保持契約書", "", pair, "", "第2条　本契約は、電磁的記録により締結する。", ""].join("\n");
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", source, "term"), []);
    const english = 'You may give notice by Registered Mail or Courier Delivery (together, the "Notice Methods").';
    const englishSentence = tokensOf(en, english);
    assert.ok(englishSentence !== undefined);
    assert.equal(nameBefore(englishSentence, english.indexOf("("), ["or"]), undefined);
    const titled = 'Notices By Registered Mail Or Courier Delivery (the "Notice Methods") apply.';
    const titledSentence = tokensOf(en, titled);
    assert.ok(titledSentence !== undefined);
    assert.equal(nameBefore(titledSentence, titled.indexOf("("), ["or"]), undefined);
    const both = "甲の役員及び従業員（以下「役員等」という。）は、秘密を守る。";
    const bothSentence = tokensOf(ja, both);
    assert.ok(bothSentence !== undefined);
    assert.equal(nameBefore(bothSentence, both.indexOf("（"), ["及び"]), undefined);
  });

  it("still reads a name after a particle that is no conjunction (と)", () => {
    const text = "甲は北浜商事株式会社と業務委託契約（以下「本契約」という。）を結ぶ。";
    const sentence = tokensOf(ja, text);
    assert.ok(sentence !== undefined);
    assert.equal(nameBefore(sentence, text.indexOf("（"), ["または"]), "業務委託契約");
  });

  it("does not report a use before the definition, or a short name of a short word", () => {
    const earlier = [
      "# 契約書",
      "",
      "この契約の書式は、取引の始まる前に北浜商事株式会社の法務部が用意したものである。",
      "",
      "北浜商事株式会社（以下「乙」という。）は、次のとおり契約を結ぶ。",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", earlier, "term"), []);
    const short = ["# 規約", "", "利用者（以下「ユーザー」という。）は、次に従う。", "", "第1条　利用者は、規約を守る。", ""].join("\n");
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", short, "term"), []);
    const oneWord = ["# Terms", "", 'These terms are between you and Acme ("Supplier").', "", "1. Acme may change the terms.", ""].join("\n");
    assert.deepEqual(valuesOf(en, "defined-name-repeated", oneWord, "term"), []);
  });

  it("does not report a contact field however long its value, but does report a sentence after a contact label", () => {
    const ja_ = (line: string): string[] => valuesOf(ja, "defined-name-repeated", `${JA_PARTIES}\n${line}\n`, "term");
    assert.deepEqual(ja_("- お問い合わせ先：株式会社みなと製作所 個人情報保護管理者（privacy@example.com）"), []);
    assert.deepEqual(ja_("- 連絡先：株式会社みなと製作所 総務部 個人情報担当 平日10時から17時まで"), []);
    assert.deepEqual(ja_("- 宛先：〒100-0001 東京都千代田区一丁目1番1号 株式会社みなと製作所 総務部"), []);
    assert.deepEqual(ja_("- 窓口：個人情報お問い合わせ窓口（株式会社みなと製作所）"), []);
    assert.deepEqual(ja_("**担当**：株式会社みなと製作所 総務部 法務課 契約管理チーム 第二グループ"), []);
    assert.deepEqual(ja_("- 連絡先：株式会社みなと製作所は、平日10時から17時まで問い合わせを受け付ける"), ["name 甲"]);
    assert.deepEqual(ja_("- 窓口：株式会社みなと製作所 総務部が、平日10時から17時まで問い合わせを受け付ける。"), ["name 甲"]);
    assert.deepEqual(ja_("- 備考：〒100-0001 東京都千代田区一丁目1番1号 株式会社みなと製作所 総務部"), ["name 甲"]);
    assert.deepEqual(ja_("1. 連絡先：株式会社みなと製作所 総務部 個人情報担当 平日10時から17時まで"), []);
    assert.deepEqual(ja_("- 連絡先：株式会社みなと製作所、平日10時から17時まで個人情報に関する問い合わせを受け付ける"), ["name 甲"]);
    const head = ["# Terms", "", 'These terms govern the App provided by Hibari Lab Inc. ("Hibari Lab", "we" or "us").', ""];
    const en_ = (line: string): string[] => valuesOf(en, "defined-name-repeated", [...head, line, ""].join("\n"), "term");
    assert.deepEqual(en_("- Contact: Privacy Office, Hibari Lab Inc., 2-4-1 Marunouchi, Chiyoda-ku, Tokyo (privacy@example.com)"), []);
    assert.deepEqual(en_("- Contact: Hibari Lab Inc. may change the App at any time without notice."), ["name Hibari Lab"]);
    assert.deepEqual(en_("- Personal Information Contact: Hibari Lab Inc., Privacy Office"), []);
    assert.deepEqual(en_("- Contact: Hibari Lab Inc., which may change the App at any time without notice"), ["name Hibari Lab"]);
  });

  it("does not report a signature line, a line giving the short name, or the name inside a longer word", () => {
    const signed = `${JA_PARTIES}\n第1条\u3000乙は、甲の予約を行う。\n\n甲\u3000東京都千代田区一丁目 株式会社みなと製作所\n\n株式会社みなと製作所\n\n第2条\u3000株式会社みなと製作所大阪支店は対象外とする。\n`;
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", signed, "term"), []);
  });

  it("does not report a field that addresses the party by its full name, but does report a sentence after a label", () => {
    const head = ["# Terms", "", 'These terms govern the App provided by Hibari Lab Inc. ("Hibari Lab", "we" or "us").', ""];
    const addressed = [...head, "Send notices by post to:", "", "- Address: 2-4-1 Marunouchi, Tokyo", "- Attention: Hibari Lab Inc., Member Support", ""];
    assert.deepEqual(valuesOf(en, "defined-name-repeated", addressed.join("\n"), "term"), []);
    const japanese = `${JA_PARTIES}\n- 宛先：株式会社みなと製作所 総務部\n`;
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", japanese, "term"), []);
    const sentence = [...head, "Note: Hibari Lab Inc. may change the App at any time without notice.", ""];
    assert.deepEqual(valuesOf(en, "defined-name-repeated", sentence.join("\n"), "term"), ["name Hibari Lab"]);
    assert.deepEqual(valuesOf(en, "defined-name-repeated", [...head, "Note: Hibari Lab Inc. shall pay", ""].join("\n"), "term"), ["name Hibari Lab"]);
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", `${JA_PARTIES}\n注記：株式会社みなと製作所は、毎月末日までに代金を全額支払う\n`, "term"), [
      "name 甲",
    ]);
  });

  it("does not report a closing signature with no label, but does report the name opening a sentence or continuing a line", () => {
    const head = ["# Terms", "", 'These terms govern the App provided by Hibari Lab Inc. ("Hibari Lab", "we" or "us").', ""];
    const en_ = (...lines: string[]): string[] => valuesOf(en, "defined-name-repeated", [...head, ...lines, ""].join("\n"), "term");
    assert.deepEqual(en_("These terms apply in Japan.", "", "Hibari Lab Inc., Customer Support"), []);
    assert.deepEqual(en_("Hibari Lab Inc. may change the App at any time."), ["name Hibari Lab"]);
    assert.deepEqual(en_("Questions about the App are answered by", "Hibari Lab Inc., Customer Support"), ["name Hibari Lab"]);
    assert.deepEqual(en_("These terms apply in Japan.", "", "Hibari Lab Inc., as Supplier, shall pay"), ["name Hibari Lab"]);
    assert.deepEqual(en_("Hibari Lab Inc., Customer Support", "", "These terms apply in Japan."), ["name Hibari Lab"]);
    assert.deepEqual(en_("These terms apply in Japan.", "", "Hibari Lab Inc., Customer Support", "Tel. 03-5555-0100"), []);
    const ja_ = (...lines: string[]): string[] => valuesOf(ja, "defined-name-repeated", `${JA_PARTIES}\n${lines.join("\n")}\n`, "term");
    assert.deepEqual(ja_("第1条　乙は、甲の予約を行う。", "", "株式会社みなと製作所 総務部 契約管理課"), []);
    assert.deepEqual(ja_("株式会社みなと製作所は、毎月末日までに代金を支払う。"), ["name 甲"]);
    assert.deepEqual(ja_("第1条　乙は、甲の予約を行う。", "", "株式会社みなと製作所、毎月末日までに代金を支払う"), ["name 甲"]);
  });

  it("isSignatureLine and opensClosingBlock: the name and an address's parts, in the last block", () => {
    assert.ok(isSignatureLine("Hibari Lab Inc., Customer Support", "Hibari Lab Inc"));
    assert.ok(isSignatureLine("株式会社みなと 総務部", "株式会社みなと"));
    assert.ok(!isSignatureLine("Hibari Lab Inc., as Supplier", "Hibari Lab Inc"));
    assert.ok(!isSignatureLine("株式会社みなと、甲として", "株式会社みなと"));
    assert.ok(!isSignatureLine("Support: Hibari Lab Inc", "Hibari Lab Inc"));
    assert.ok(!isSignatureLine("Hibari Lab Inc., Customer Support, Member Services Department, Tokyo", "Hibari Lab Inc"));
    const source = "Text.\n\nName, Part\nTel. 1\n";
    assert.ok(opensClosingBlock(source, 7, 17));
    assert.ok(opensClosingBlock("Name, Part", 0, 10));
    assert.ok(!opensClosingBlock("Text.\nName, Part", 6, 16));
    assert.ok(!opensClosingBlock("Name, Part\n\nMore text.", 0, 10));
    assert.ok(opensClosingBlock("Text.\r\n\r\nName, Part\r\n", 9, 19));
  });

  it("reads a long name followed by a joining word (及び) as standing alone, but not one inside a longer word", () => {
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", `${JA_PARTIES}\n第1条\u3000株式会社みなと製作所及び乙は、秘密を守る。\n`, "term"), ["name 甲"]);
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", `${JA_PARTIES}\n第1条\u3000株式会社みなと製作所大阪支店は対象外とする。\n`, "term"), []);
  });

  it("does not read the last words of a clause that the label names as a whole", () => {
    const read = (text: string): string | undefined => {
      const sentence = tokensOf(en, text);
      assert.ok(sentence !== undefined);
      return nameBefore(sentence, text.lastIndexOf("("));
    };
    assert.equal(read('Each holder of a certificate that represented any share of Harbour Common Stock (each, a "Certificate") may exchange it.'), undefined);
    assert.equal(read('Each plan listed for the employees of Harbour Works Ltd (collectively, the "Plans") continues.'), undefined);
    assert.equal(
      read('The Indenture, dated as of May 2, 2011, as amended on February 13, 2013 and January 26, 2015 (the "Trust Indenture") remains.'),
      undefined,
    );
    assert.equal(read('One share of a class designated preference stock, with a par value of $1.00 (the "Preference Stock") is issued.'), undefined);
    assert.equal(read('It answers messages from customers and other users of Customer\'s Web site ("Users").'), undefined);
    assert.equal(read('All reports issued by the accountants with respect thereto (the "Financial Statements") are true.'), undefined);
    assert.equal(read('This agreement is made with Harbour Works Ltd (the "Supplier").'), "Harbour Works Ltd");
    assert.equal(read('It is made with Harbour 24 Ltd (the "Carrier") only.'), "Harbour 24 Ltd");
  });

  it("does not report a clause's last words named by its label, but does report a party named again", () => {
    const source = [
      "# Merger Agreement",
      "",
      'Each holder of a certificate that represented any share of Harbour Common Stock (each, a "Certificate") may exchange it.',
      "",
      'This agreement is between Harbour Works Ltd (the "Company") and North Trading Inc (the "Parent").',
      "",
      "1. Each share of Harbour Common Stock is cancelled, and Harbour Works Ltd pays the price.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-name-repeated", source, "term"), ["name Company"]);
  });

  it("reads a Japanese name with Latin letters in it (株式会社ABC) as a long name", () => {
    const source = ["# 契約書", "", "株式会社ABC（以下「甲」という。）は、次のとおり契約を結ぶ。", "", "第1条　株式会社ABCは、代金を支払う。", ""].join("\n");
    assert.deepEqual(valuesOf(ja, "defined-name-repeated", source, "term"), ["name 甲"]);
  });

  it("reports the long name when the short name is its first word, but not a line that gives the short name beside it", () => {
    const head = ["# Terms", "", 'These terms govern the App provided by Pinecone Software Ltd ("Pinecone").', ""];
    assert.deepEqual(
      valuesOf(en, "defined-name-repeated", [...head, "To the extent permitted by law, Pinecone Software Ltd is not liable.", ""].join("\n"), "term"),
      ["name Pinecone"],
    );
    assert.deepEqual(valuesOf(en, "defined-name-repeated", [...head, "Pinecone (Pinecone Software Ltd) is not liable.", ""].join("\n"), "term"), []);
  });
});

describe("defined-term-form: an ordinary phrase that shares a word with a defined term", () => {
  const tokensOf = (words: readonly (readonly [string, string])[]): Token[] =>
    words.map(([surface, pos], index) => ({ surface, pos, span: { start: index * 10, end: index * 10 + surface.length } }));

  it("does not report a phrase inside a longer defined term, a narrowed noun, or a noun heading a kind of thing", () => {
    const source = [
      "# Merger Agreement",
      "",
      '1. "Company" means Southfield Tools. "Parent" means Northwind Holdings. "Certificate" means a certificate for a Share.',
      "",
      '2. The Company shall file a certificate of merger for the Merger (the "Certificate of Merger"). The Merger takes effect on filing.',
      "",
      "3. Parent pays for each Certificate. The Company may hold cash in certificates of deposit. The Company is a limited liability company.",
      "",
      "4. The Company has not been in a tax group with a common parent.",
      "",
    ].join("\n");
    assert.deepEqual(valuesOf(en, "defined-term-form", source, "term"), []);
  });

  it("does not report the term joined by and / or to an ordinary word in front of a noun they share", () => {
    const head = ["# Supply Agreement", "", '1. "Supplier" means Southfield Mills. "Buyer" means Northwind Foods.', ""];
    const shared = [...head, "2. The Supplier keeps forecasts, customer and supplier information and plans secret. The Supplier delivers to the Buyer.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", shared.join("\n"), "term"), []);
    const alone = [...head, "2. The Supplier keeps forecasts and plans secret. The supplier delivers to the Buyer. The Supplier invoices the Buyer.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", alone.join("\n"), "term"), ["case Supplier"]);
  });

  it("still reports the defined term in lower case after a pointing word, or before of and a particular thing", () => {
    const head = ["# Agreement", "", '1. "Party" means the Buyer or the Seller. "Certificate" means a certificate for a Share.', ""];
    const other = [...head, "2. Each Party pays its costs. A Party gives notice to the other party.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", other.join("\n"), "term"), ["case Party"]);
    const particular = [...head, "2. Each Certificate is cancelled. Each Certificate is paid. The certificate of the holder is void.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", particular.join("\n"), "term"), ["case Certificate"]);
  });

  it("does not report a quoted term the words before it name as a term, but does report one quoted again", () => {
    const head = ["# Agreement", "", '1. "Material Adverse Effect" means a change that harms the Company.', ""];
    const named = [
      ...head,
      '2. A change excluded from the definition of "Material Adverse Effect" may be counted. So may the term "Material Adverse Effect".',
      "",
    ];
    assert.deepEqual(valuesOf(en, "defined-term-form", named.join("\n"), "term"), []);
    const quoted = [...head, '2. No "Material Adverse Effect" has occurred.', ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", quoted.join("\n"), "term"), ["quoted Material Adverse Effect"]);
  });

  it("does not report the rest of a kind (other companies), but does report the others among the defined ones", () => {
    const head = [
      "# Merger Agreement",
      "",
      '1. "Company" means Southfield Tools. "Parent" means Northwind Holdings.',
      "",
      "2. The Company acts. The Company pays.",
      "",
    ];
    const kind = [...head, "3. An effect is measured relative to other companies in the industries in which the Company operates.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", kind.join("\n"), "term"), []);
    const others = [...head, "3. Parent may merge with the other companies before the Company closes.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", others.join("\n"), "term"), ["case Company"]);
  });

  it("isNarrowedUse: a kind pointer bare before a plural narrows; after a determiner or before a singular it points", () => {
    const plural = (words: readonly (readonly [string, string])[]): Token[] =>
      tokensOf(words).map((token, index, all) => (index === all.length - 1 ? { ...token, features: { Number: "Plur" } } : token));
    const at = (tokens: readonly Token[]): number => tokens.length - 1;
    const bare = plural([
      ["to", "PART"],
      ["other", "ADJ"],
      ["companies", "NOUN"],
    ]);
    assert.equal(isNarrowedUse(bare, at(bare), ["other"], ["other"]), true);
    assert.equal(isNarrowedUse(bare, at(bare), ["other"]), false);
    const determined = plural([
      ["the", "DET"],
      ["other", "ADJ"],
      ["companies", "NOUN"],
    ]);
    assert.equal(isNarrowedUse(determined, at(determined), ["other"], ["other"]), false);
    const singular = tokensOf([
      ["to", "PART"],
      ["other", "ADJ"],
      ["party", "NOUN"],
    ]);
    assert.equal(isNarrowedUse(singular, 2, ["other"], ["other"]), false);
  });

  it("does not report another agreement a gerund inside the noun phrase narrows, but does report one a verb takes as its object", () => {
    const head = [
      "# License Agreement",
      "",
      'This License Agreement (the "License Agreement") is made between Harbour Works Ltd (the "Licensor") and Northwind Media Inc.',
      "",
    ];
    const narrowed = [
      ...head,
      "1. The Licensor keeps rights under that certain branding license agreement with a third party. The License Agreement binds the Licensor.",
      "",
    ];
    assert.deepEqual(valuesOf(en, "defined-term-form", narrowed.join("\n"), "term"), []);
    const object = [...head, "1. The Licensor may end it by terminating license agreement in writing. The License Agreement binds the Licensor.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", object.join("\n"), "term"), ["case License Agreement"]);
  });

  it("isNarrowedUse: a gerund inside the noun phrase narrows the use; one after a preposition does not", () => {
    const gerund = (opener: readonly [string, string]): Token[] => [
      ...tokensOf([opener, ["branding", "VERB"], ["agreement", "NOUN"]]).map((token, index) =>
        index === 1 ? { ...token, features: { VerbForm: "Ger" } } : token,
      ),
    ];
    assert.equal(isNarrowedUse(gerund(["certain", "ADJ"]), 2, ["other"]), true);
    assert.equal(isNarrowedUse(gerund(["a", "DET"]), 2, ["other"]), true);
    assert.equal(isNarrowedUse(gerund(["by", "ADP"]), 2, ["other"]), false);
    assert.equal(
      isNarrowedUse(
        tokensOf([
          ["a", "DET"],
          ["signed", "VERB"],
          ["agreement", "NOUN"],
        ]),
        2,
        ["other"],
      ),
      false,
    );
  });

  it('does not report a term an attached instrument names again in a bracket (referred to herein as the "Series B Stock")', () => {
    const head = [
      "# Merger Agreement",
      "",
      '1. "Company" means Southfield Tools. "Series B Stock" means the preference stock of the Company.',
      "",
      "2. The Company holds the Series B Stock.",
      "",
    ];
    const attached = [
      ...head,
      "EXHIBIT A",
      "",
      'A series is designated "Series B Preference Stock" (referred to herein as the "Series B Stock"). The Company may redeem it.',
      "",
    ];
    assert.deepEqual(valuesOf(en, "defined-term-form", attached.join("\n"), "term"), []);
    const quoted = [...head, '3. The Company may redeem the "Series B Stock" (in whole or in part).', ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", quoted.join("\n"), "term"), ["quoted Series B Stock"]);
  });

  it("isInNamingBracket: only naming words between the opening bracket and the quote", () => {
    const markers = ["the", "hereinafter", "referred to as", "referred to herein as"];
    const at = (text: string): number => text.lastIndexOf('"');
    const named = 'Preference Stock (referred to herein as the "';
    assert.equal(isInNamingBracket(named, at(named), markers), true);
    const hereinafter = 'Agreement (hereinafter "';
    assert.equal(isInNamingBracket(hereinafter, at(hereinafter), markers), true);
    const other = 'Stock (as amended by the "';
    assert.equal(isInNamingBracket(other, at(other), markers), false);
    const bare = 'Stock ("';
    assert.equal(isInNamingBracket(bare, at(bare), markers), false);
    const none = 'redeem the "';
    assert.equal(isInNamingBracket(none, at(none), markers), false);
  });

  it("isNarrowedUse: an adjective or a noun before the use, not a pointing word", () => {
    const pointers = ["other", "next"];
    assert.equal(
      isNarrowedUse(
        tokensOf([
          ["common", "ADJ"],
          ["parent", "NOUN"],
        ]),
        1,
        pointers,
      ),
      true,
    );
    assert.equal(
      isNarrowedUse(
        tokensOf([
          ["liability", "NOUN"],
          ["company", "NOUN"],
        ]),
        1,
        pointers,
      ),
      true,
    );
    assert.equal(
      isNarrowedUse(
        tokensOf([
          ["Other", "ADJ"],
          ["party", "NOUN"],
        ]),
        1,
        pointers,
      ),
      false,
    );
    assert.equal(
      isNarrowedUse(
        tokensOf([
          ["the", "DET"],
          ["party", "NOUN"],
        ]),
        1,
        pointers,
      ),
      false,
    );
    assert.equal(isNarrowedUse(tokensOf([["party", "NOUN"]]), 0, pointers), false);
    assert.equal(
      isNarrowedUse(
        tokensOf([
          ["契約", "NOUN"],
          ["services", "NOUN"],
        ]),
        1,
        pointers,
      ),
      false,
    );
  });

  it("does not report a term picked out of its kind (some of these terms), and still reports all of them", () => {
    const head = ["# Terms", "", 'We may update these Terms of Service ("Terms") in the future. You accept the Terms by using the service.', ""];
    const some = [...head, "Typically these changes clarify some of these terms by linking to a related policy.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", some.join("\n"), "term"), []);
    const all = [...head, "You accept all of these terms by using the service.", ""];
    assert.deepEqual(valuesOf(en, "defined-term-form", all.join("\n"), "term"), ["case Terms"]);
  });

  it("isPartitiveUse: a quantifier, of and a determiner before the use", () => {
    const words = (quantifier: string, of = "of", determiner: readonly [string, string] = ["these", "DET"]): Token[] =>
      tokensOf([[quantifier, "DET"], [of, "ADP"], determiner, ["terms", "NOUN"]]);
    assert.equal(isPartitiveUse(words("Some"), 3, ["some", "many"]), true);
    assert.equal(isPartitiveUse(words("all"), 3, ["some", "many"]), false);
    assert.equal(isPartitiveUse(words("some", "for"), 3, ["some"]), false);
    assert.equal(isPartitiveUse(words("some", "of", ["new", "ADJ"]), 3, ["some"]), false);
    assert.equal(isPartitiveUse(words("some"), 1, ["some"]), false);
    assert.equal(isPartitiveUse([], 0, ["some"]), false);
  });

  it("headsKindPhrase: of and a bare lower-case noun after the use", () => {
    assert.equal(
      headsKindPhrase(
        tokensOf([
          ["certificates", "NOUN"],
          ["of", "ADP"],
          ["deposit", "NOUN"],
        ]),
        0,
      ),
      true,
    );
    assert.equal(
      headsKindPhrase(
        tokensOf([
          ["certificate", "NOUN"],
          ["of", "ADP"],
          ["the", "DET"],
        ]),
        0,
      ),
      false,
    );
    assert.equal(
      headsKindPhrase(
        tokensOf([
          ["certificate", "NOUN"],
          ["of", "ADP"],
          ["Acme", "PROPN"],
        ]),
        0,
      ),
      false,
    );
    assert.equal(
      headsKindPhrase(
        tokensOf([
          ["certificate", "NOUN"],
          ["for", "ADP"],
          ["deposit", "NOUN"],
        ]),
        0,
      ),
      false,
    );
    assert.equal(
      headsKindPhrase(
        tokensOf([
          ["certificate", "NOUN"],
          ["of", "ADP"],
        ]),
        0,
      ),
      false,
    );
  });

  it("insideLongerTerm: the use inside another defined term written in any case", () => {
    const source = "file a certificate of merger now";
    assert.equal(insideLongerTerm(source, 22, "Merger", ["Merger", "Certificate of Merger"]), true);
    assert.equal(insideLongerTerm(source, 7, "Certificate", ["Certificate of Merger"]), true);
    assert.equal(insideLongerTerm(source, 22, "Merger", ["Merger", "Plan of Merger"]), false);
    assert.equal(insideLongerTerm("merger", 0, "Merger", ["Certificate of Merger"]), false);
    assert.equal(insideLongerTerm("the agent of agent here", 13, "Agent", ["Agent of Agent"]), true);
  });

  it("isNamedAsTerm: a cue word right before the quote, as a whole word, in any case", () => {
    const cues = ["definition of", "the term"];
    assert.equal(isNamedAsTerm('the definition of "X"', 18, cues), true);
    assert.equal(isNamedAsTerm('The Term "X"', 9, cues), true);
    assert.equal(isNamedAsTerm('redefinition of "X"', 16, cues), false);
    assert.equal(isNamedAsTerm('a copy of "X"', 10, cues), false);
    assert.equal(isNamedAsTerm('"X"', 0, [""]), false);
  });
});
