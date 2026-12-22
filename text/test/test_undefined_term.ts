import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { namedTerms, undefinedTerms, type TermWords } from "../packages/chaff/src/detectors/undefined-term.ts";
import { capitalisedTerms, namedWords, readableText, setApartSpans, type CapitalisedInput } from "../packages/chaff/src/detectors/capitalised-term.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter, Token } from "../packages/chaff/src/plugin.ts";

// undefined-term: a Japanese term written with the document's prefix for defined terms (本成果物) that the document
// defines nowhere. Self-written text.

const termsIn = (adapter: LanguageAdapter, source: string, genre = "legal/contract"): string[] =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), {}, false, genre)
    .findings.filter((finding) => finding.rule === "undefined-term")
    .map((finding) => String(finding.values["term"]));

before(async () => {
  await ja.prepare?.({ pos: true });
  await en.prepare?.({ pos: true });
});

const HEAD = ["# 業務委託契約書", "", "第1条　甲は、ウェブサイトの保守の業務（以下「本業務」という。）を乙に委託する。", ""];
const ja_ = (...lines: string[]): string => [...HEAD, ...lines, ""].join("\n");

describe("undefined-term", () => {
  it("reports a term in the defined form that the document never defines, once", () => {
    assert.deepEqual(termsIn(ja, ja_("第2条　乙は、本成果物を甲に提出する。", "", "第3条　甲は、本成果物を検査する。")), ["本成果物"]);
    assert.deepEqual(termsIn(ja, ja_("第2条　本規約は、本アプリの利用に適用する。")), ["本アプリ"]);
  });

  it("does not report defined terms, their other-prefix forms, or terms that start with one", () => {
    assert.deepEqual(termsIn(ja, ja_("第2条　乙は、本業務を誠実に行う。")), []);
    assert.deepEqual(termsIn(ja, ja_("第2条　乙は、本件業務を誠実に行う。")), []);
    assert.deepEqual(termsIn(ja, ja_("第2条　乙は、本業務上知り得た情報を守る。")), []);
  });

  it("does not report the document's names for itself and its parts, quoted terms, or single words", () => {
    assert.deepEqual(termsIn(ja, ja_("第2条　本条及び本項の定めは、本契約の終了後も効力を有する。")), []);
    assert.deepEqual(termsIn(ja, ja_("第2条　本利用規約と本サイトの定めに従う。")), []);
    assert.deepEqual(termsIn(ja, ja_("第2条　乙が作成した情報（以下、本条において「本情報」といいます。）は、本情報として扱う。")), []);
    assert.deepEqual(termsIn(ja, ja_("第2条　本人は、本日、本社に出向く。")), []);
  });

  it("reads a term named alone on an item of a definition list, or in quotes, as defined, and so the words that follow it", () => {
    const listed = (use: string): string =>
      ja_("第2条（定義）", "", "①　本報告書", "", "　乙が甲に提供する、本業務に関する報告書をいう。", "", ["第3条　甲は、", use, "に通知する。"].join(""));
    assert.deepEqual(termsIn(ja, listed("本報告書提出後1週間以内")), []);
    assert.deepEqual(termsIn(ja, listed("本報告書確認完了")), []);
    const markdownList = ja_(
      "第2条　用語の定義は次のとおりとする。",
      "",
      "2.  本発明",
      "",
      "　本業務の過程で得た発明を意味する。",
      "",
      "第3条　本発明者は、甲に通知する。",
    );
    assert.deepEqual(termsIn(ja, markdownList), []);
    const halfWidthStop = ja_("第2条　甲および乙は、共同して研究（以下「本研究」という｡）を行う。", "", "第3条　乙は、本研究期間中、本研究担当者を置く。");
    assert.deepEqual(termsIn(ja, halfWidthStop), []);
  });

  it("still reports a defined term with a group's mark, and a term only an item holding a phrase starts with", () => {
    assert.deepEqual(termsIn(ja, ja_("第2条　乙は、本業務等の記録を保管する。")), ["本業務等"]);
    const listed = ja_("第2条（定義）", "", "①　本報告書", "", "　乙が甲に提供する報告書をいう。", "", "第3条　本報告書等の権利は、甲に帰属する。");
    assert.deepEqual(termsIn(ja, listed), ["本報告書等"]);
    const phrase = ja_("第2条　乙は、次の事項を行う。", "", "1　本成果物の納入", "", "第3条　甲は、本成果物を検査する。");
    assert.deepEqual(termsIn(ja, phrase), ["本成果物"]);
  });

  it("namedTerms finds the prefixed words in quotes and alone on a list item", () => {
    const source = ["（以下「本研究」という｡）", "②　本報告書", "2.  本発明", "（3）本件技術", "1　本成果物の納入", "1　対象データ", "本日"].join("\n");
    assert.deepEqual(namedTerms(source, ["本", "本件"]), ["本研究", "本報告書", "本発明", "本件技術", "本成果物の納入"]);
    assert.deepEqual(namedTerms(source, []), []);
    assert.deepEqual(namedTerms("", ["本"]), []);
  });

  it("does not read a document that defines no term with the prefix, nor outside the contract genres", () => {
    assert.deepEqual(termsIn(ja, "第1条　甲は、業務（以下「対象業務」という。）を委託する。\n\n第2条　乙は、本成果物を提出する。\n"), []);
    assert.deepEqual(termsIn(ja, ja_("第2条　本件建物を明け渡す。"), "legal/judgment"), []);
    assert.deepEqual(termsIn(ja, ja_("第2条　乙は、本成果物を甲に提出する。"), "business/report"), []);
  });
});

const EN_HEAD = [
  "# Services Agreement",
  "",
  'This Services Agreement (this "Agreement") is made between Harbour Works Ltd (the "Supplier") and Northwind Retail Inc. (the "Customer").',
  "",
  '1.1 The Supplier shall provide the hosting services described in Schedule A (the "Services").',
  "",
];
const en_ = (...lines: string[]): string => [...EN_HEAD, ...lines.flatMap((line) => [line, ""])].join("\n");

describe("undefined-term in English", () => {
  it("reports a capitalised term used inside a sentence that the document never defines, once", () => {
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier shall provide the Services to the Customer and its Affiliates.")), ["Affiliates"]);
    const twice = en_("1.2 Each party may disclose Proprietary Data to the other.", "1.3 Each party shall protect Proprietary Data.");
    assert.deepEqual(termsIn(en, twice), ["Proprietary Data"]);
  });

  it("does not read a document with fewer than two definitions written with a defining word, nor outside the contract genres", () => {
    const one = ['1. The Supplier provides the services (the "Services").', "", "2. The Customer and its Affiliates may use the Services.", ""].join("\n");
    assert.deepEqual(termsIn(en, one), []);
    const bare = ['1. Harbour Works Ltd ("Harbour") serves Northwind ("Northwind").', "", "2. Harbour serves Northwind and its Affiliates.", ""].join("\n");
    assert.deepEqual(termsIn(en, bare), []);
    assert.deepEqual(termsIn(en, en_("1.2 The Customer and its Affiliates may use the Services."), "business/report"), []);
  });

  it("does not report defined, quoted or bold terms in any case or number, nor runs holding one", () => {
    assert.deepEqual(termsIn(en, en_("1.2 The Customer and its customers may use the Services and the Customer Portal.")), []);
    assert.deepEqual(termsIn(en, en_('"Affiliate" means an entity that controls a party.', "1.2 The Customer and its Affiliates may use the Services.")), []);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier keeps the **Security Measures** in force.", "1.3 The Supplier may change the Security Measures.")), []);
    assert.deepEqual(
      termsIn(en, en_('1.2 A "Commercial AI System" may not use the Services.', "1.3 The Customer may not resell any Commercial AI System.")),
      [],
    );
    assert.deepEqual(termsIn(en, en_('"Third-Party Platform" means a service run by another.', "1.2 The Customer may connect Third-Party Platforms.")), []);
  });

  it("does not report names: laws, bodies, places, parties, weekdays, the Internet", () => {
    const names = [
      "1.2 The Supplier complies with the Federal Trade Commission Act and the Department of Commerce rules.",
      "1.3 This Agreement is governed by the laws of the State of New York and of California.",
      "1.4 The Supplier is not liable for an outage of the Internet, and the Vendor shall report on Monday.",
      "1.5 The Supplier and the Customer, together the Parties, agree to these terms.",
    ];
    assert.deepEqual(termsIn(en, en_(...names)), []);
  });

  it("reads a name word written in the plural only in the plural: Terms names a document, a Term is a period", () => {
    const renewal = en_('1.2 This Agreement runs for one year (the "Initial Term"). The Initial Term and each Renewal Term are the "Agreement Term".');
    assert.deepEqual(termsIn(en, renewal), ["Renewal Term"]);
    assert.deepEqual(termsIn(en, en_("1.2 The Customer accepts the Hosting Terms and the Hosting Conditions.")), []);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier complies with the Supplier Code and the Hosting Policies.")), []);
  });

  it("does not report a line of insurance cover in a list of required coverages", () => {
    const coverages = en_("1.2 The Supplier shall carry Occupational Disease Insurance if the state where the work is performed requires it.");
    assert.deepEqual(termsIn(en, coverages), []);
  });

  it("counts a lower-case use only where a reader sees it, not in a link's destination", () => {
    const linked = en_("1.2 See the [setup guide](https://example.com/admin-portal).", "1.3 The Customer may use the Admin Portal.");
    assert.deepEqual(termsIn(en, linked), ["Admin Portal"]);
    const readable = readableText("[a](https://x.example/b) and <https://y.example> c");
    assert.equal(readable.length, "[a](https://x.example/b) and <https://y.example> c".length);
    assert.equal(readable.replaceAll(/\s+/gu, " "), "[a and c");
  });

  it("does not report references, a word at a sentence start or after a mark, a modifier, or a word also written in lower case", () => {
    assert.deepEqual(termsIn(en, en_("1.2 Section 4.1 and Sections 2 and 3 survive, as does Schedule B.")), []);
    assert.deepEqual(termsIn(en, en_("Upon notice, the Supplier stops.", "1.2 A breach of Section 3 (Accounts) ends the Services.")), []);
    assert.deepEqual(termsIn(en, en_("1.2 The Customer may buy the Premium plan.")), []);
    assert.deepEqual(termsIn(en, en_("1.2 The Customer may close its account.", "1.3 The Customer is responsible for its Account.")), []);
  });

  it("does not report what markup sets apart: headings, links, tables, list labels, HTML elements", () => {
    const marked = [
      "## 2. Fees for the Hosting Plan",
      "1.2 The Customer may [read the Usage Guide](https://example.com/guide).",
      "| Fee | Amount |\n| --- | --- |\n| the Hosting Fee | $10 |",
      "- the Support Desk: open on weekdays.",
      '1.3 The Customer may contact the <span class="x">Help Center</span>.',
    ];
    assert.deepEqual(termsIn(en, en_(...marked)), []);
  });

  it("does not report a name the words around it show: a longer name, a number, its definition, a capacity, its initials", () => {
    const names = [
      "1.2 The Supplier complies with the Federal Food, Drug, and Cosmetic Act and the policies of Post Holdings, Inc. and Davis Polk & Wardwell LLP.",
      '1.3 The Supplier meets Proposition 65, provides a Certificate of Analysis ("COA") and reports to the Food and Drug Administration (the "FDA").',
      "1.4 Disputes are heard in Canton, Ohio, or in London, United Kingdom.",
      "1.5 The fee is due on the Closing (as defined in the Merger Agreement).",
      "1.6 The loan was made by Harbour Works Ltd, as Administrative Agent, and Northwind Retail Inc., as the Borrower.",
      '1.7 "IRS" means the Internal Revenue Service.',
      "1.8 No Representation or Warranty. Neither party makes any other promise.",
      "1.9 The Chief Executive Officer of the Customer signs, save for acts of God.",
      "1.10 On leaving, the Supplier signs the Exit Certificate attached hereto as Schedule B.",
      "1.11 The Customer issues the Order Form annexed to this Agreement.",
      "1.12 The Supplier supports projects in the Open Source Software (OSS) community.",
      "1.13 The fee bears interest at the prime rate of Harbour Bank, N.A. and is advised by Barrow Hale & Co. LLC.",
      "1.14 The notes are held by Kestrel Capital, L.P and Northwind Financial, S.A. de C.V., Sociedad Anonima.",
      "1.15 Shares trade on Nasdaq. Returns go to the Internal Revenue Service. Notices run in The Harbour Street Journal.",
      "1.16 The Supplier reports to the Committee on Harbour Trade and the State of the Bay, and follows the Guidelines on Fair Dealing.",
      "1.17 The shares trade on the Bolsa Northwind de Valores.",
    ];
    assert.deepEqual(termsIn(en, en_(...names)), []);
  });

  it("does not report the titles a run-together list's bullets open (· Knock at the Gate, o Harbour Lights Show)", () => {
    const items = [
      "1.2 The following are excluded: · Annual Gala Events reserved for the network o Harbour Lights Show one hour o Five One Hour Harbour Contender Shows.",
      "1.3 Any content utilizing the following trademarks: · Knock at the Gate (Trademarked) · Hometown Hero (Trademarked).",
      "1.4 Any content utilizing the following properties: · State of the Bay · Salute to Courage · Inspiration Project · The Mission",
    ];
    assert.deepEqual(termsIn(en, en_(...items)), []);
  });

  it("still reports a term inside a bulleted item that goes on as a sentence", () => {
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier shall: · deliver the goods · Harbour Works shall protect Proprietary Data.")), ["Proprietary Data"]);
  });

  it("still reports a term the words around it do not make a name", () => {
    assert.deepEqual(termsIn(en, en_("1.2 With respect to Proprietary Data, Receiving Party shall return it.")), ["Proprietary Data"]);
    assert.deepEqual(termsIn(en, en_("1.2 Under the Master Plan, Harbour Works Ltd pays the Supplier.")), ["Master Plan"]);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier protects Proprietary Data (as described in Schedule B).")), ["Proprietary Data"]);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier treats the data as Confidential Material.")), ["Confidential Material"]);
    assert.deepEqual(termsIn(en, en_('1.2 "IRS" means the Internal Revenue Service.', "1.3 The Supplier tells the Internal Audit Team.")), [
      "Internal Audit Team",
    ]);
    assert.deepEqual(termsIn(en, en_("1.2 Fees. The Supplier charges for Proprietary Data.")), ["Proprietary Data"]);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier keeps Proprietary Data, attached or not, in escrow.")), ["Proprietary Data"]);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier sends the Proprietary Data attached hereto as Exhibit C.")), ["Proprietary Data"]);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier keeps Proprietary Data (PII) apart.")), ["Proprietary Data"]);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier pays its Affiliates on Harbour Days.")), ["Affiliates", "Harbour Days"]);
  });

  it("does not report a defined verb written with an ending (Exploited, Exploiting where Exploit is defined)", () => {
    const exploit = '1.2 "Exploit" means to copy, sell or show a work.';
    assert.deepEqual(termsIn(en, en_(exploit, "1.3 No work may be Exploited outside the agreed area.")), []);
    assert.deepEqual(termsIn(en, en_(exploit, "1.3 The Supplier stops Exploiting the work on notice.")), []);
    assert.deepEqual(termsIn(en, en_(exploit, "1.3 The Supplier keeps an Exploitation Record.")), ["Exploitation Record"]);
  });

  it("does not report the name of a trust, a stock exchange, a foreign institution or an official manual", () => {
    const names = [
      "1.2 The notes were issued by Harbour Dealer Note Owner Trust II under an indenture with the Supplier.",
      "1.3 The paper is listed with the Northwind Stock Exchange under a programme of the Supplier.",
      "1.4 The loan was made between Nacional Harbour and the Supplier.",
      "1.5 The Supplier keeps its records in accordance with the Harbour Security Operating Manual.",
    ];
    assert.deepEqual(termsIn(en, en_(...names)), []);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier adjusts each Stock Award Exchange Ratio.")), ["Stock Award Exchange Ratio"]);
  });

  it("does not report a run cut by a page number at the end of its line (a Harbour Filing Report   41)", () => {
    const cut = "1.2 Each party shall file a Harbour Filing Report    41\n\n\n\nForm with the regulator within ten days.";
    assert.deepEqual(termsIn(en, en_(cut)), []);
    assert.deepEqual(termsIn(en, en_("1.2 Each party shall file a Harbour Filing Report    41 days after signing.")), ["Harbour Filing Report"]);
  });

  it("does not report a run that reaches the label of a field before its value (… and Ann Smith Telephone: (555) …)", () => {
    const notices = [
      "1.2 Notices go to Harbour Works Ltd, Attention: Jane R. Roe, Jr. and Ann Smith Telephone: (555) 010-0000 Facsimile: (555) 010-0001.",
      "1.3 A copy goes to the Supplier, Attention: Joe Bloggs and Mary Major Email: mary.major@example.com.",
    ];
    assert.deepEqual(termsIn(en, en_(...notices)), []);
    assert.deepEqual(termsIn(en, en_("1.2 The Supplier shall keep the Proprietary Data: the logs and the keys.")), ["Proprietary Data"]);
  });
});

describe("capitalisedTerms", () => {
  const token = (surface: string, pos: string, start: number): Token => ({ surface, pos, span: { start, end: start + surface.length } });
  /** Tokens for the words of a source split at spaces, with a part of speech by word. */
  const sentence = (source: string, pos: Readonly<Record<string, string>> = {}): Token[] =>
    [...source.matchAll(/\S+/gu)].map((match) => token(match[0], pos[match[0]] ?? "X", match.index));
  const DEFINED = [{ term: "Services" }, { term: "Customer" }];
  const WORDS = {
    names: ["Act", "Committee"],
    divisions: ["Section"],
    joiners: ["of", "and"],
    nameEnds: ["Act", "Committee"],
    tailJoiners: ["on", "de"],
    formEnds: ["Inc", "Ohio", "N.A.", "& Co."],
    definitionMarkers: ["the"],
    definedElsewhere: ["as defined in"],
    capacityMarkers: ["as"],
    articles: ["the", "a"],
    attachedCues: ["attached hereto"],
    attachedTitleEnds: ["Certificate"],
  };
  const terms = (source: string, overrides: Partial<CapitalisedInput> = {}): string[] =>
    capitalisedTerms({
      source,
      readable: source,
      sentences: [sentence(source, { plan: "NOUN" })],
      defined: DEFINED,
      named: [],
      marked: [],
      words: WORDS,
      ...overrides,
    }).map((use) => use.term);

  it("reads a run of capitalised words, joined across a joiner, after a lower-case word", () => {
    assert.deepEqual(terms("to its Affiliates ."), ["Affiliates"]);
    assert.deepEqual(terms("under the Statement of Work ."), ["Statement of Work"]);
    assert.deepEqual(terms("Affiliates may ."), []);
    assert.deepEqual(terms("( Affiliates ) may ."), []);
    assert.deepEqual(terms("the Premium plan ."), []);
    assert.deepEqual(terms(""), []);
  });

  it("needs two definitions with a defining word", () => {
    assert.deepEqual(terms("to its Affiliates .", { defined: [{ term: "Services" }] }), []);
    assert.deepEqual(terms("to its Affiliates .", { defined: [{ term: "Services" }, { term: "GPC", bare: true }] }), []);
    assert.deepEqual(terms("to its Affiliates .", { defined: [{ term: "Services" }, { term: "control" }] }), []);
  });

  it("leaves names, divisions, named, marked and lower-case words, and reports each term once", () => {
    assert.deepEqual(terms("under the Trade Act ."), []);
    assert.deepEqual(terms("under the Sections ."), []);
    assert.deepEqual(terms("to its Affiliates .", { named: ["Affiliate"] }), []);
    assert.deepEqual(terms("to its Affiliates .", { marked: [{ start: 7, end: 17 }] }), []);
    assert.deepEqual(terms("to its Affiliates and affiliates ."), []);
    assert.deepEqual(terms("to its Customer Services ."), []);
    assert.deepEqual(terms("to its Affiliates or its Affiliate ."), ["Affiliates"]);
  });

  it("leaves a run that carries a number or starts a longer name, and keeps one followed by another name", () => {
    assert.deepEqual(terms("under the Proposition 65 ."), []);
    assert.deepEqual(terms("by the Post Holdings , Inc ."), []);
    assert.deepEqual(terms("held in Canton , Ohio ."), []);
    assert.deepEqual(terms("under the Federal Food , Drug , and Cosmetic Act ."), []);
    assert.deepEqual(terms("for the Proprietary Data , Cosmetic Act ."), ["Proprietary Data"]);
    assert.deepEqual(terms("to the Master Plan , Harbour Inc ."), ["Master Plan"]);
    assert.deepEqual(terms("for the Proprietary Data , Drug and Cosmetic Act ."), ["Proprietary Data"]);
    assert.deepEqual(terms("under the Proposition\n\n65 ."), ["Proposition"]);
    assert.deepEqual(terms("files a Filing Report    41\n\nForm today ."), []);
    assert.deepEqual(terms("files a Filing Report    41 copies today ."), ["Filing Report"]);
    assert.deepEqual(terms("by Harbour Bank , N.A. today ."), []);
    assert.deepEqual(terms("by Harbour Bank , N.A today ."), []);
    assert.deepEqual(terms("by Barrow Hale & Co. LLC ."), []);
    assert.deepEqual(terms("by Harbour Bank , N.Ax today ."), ["Harbour Bank"]);
    assert.deepEqual(terms("by Harbour Bank N.A. today ."), ["Harbour Bank"]);
    assert.deepEqual(terms("by Harbour Bank , Co. today ."), ["Harbour Bank"]);
  });

  it("reads the capitalised words after a name and small words as the rest of that name, never after a term", () => {
    assert.deepEqual(terms("to the Committee on Harbour Trade ."), []);
    assert.deepEqual(terms("to the Committee on the Harbour Trade ."), []);
    assert.deepEqual(terms("under the Act of the Harbour ."), []);
    assert.deepEqual(terms("to the Committee on Harbour Trade of the Northwind ."), []);
    assert.deepEqual(terms("to the Committee de Valores ."), []);
    assert.deepEqual(terms("to its Affiliates of the Harbour ."), ["Affiliates", "Harbour"]);
    assert.deepEqual(terms("to its Affiliates on Harbour Trade ."), ["Affiliates", "Harbour Trade"]);
    assert.deepEqual(terms("to the Committee on and on Harbour Trade ."), ["Harbour Trade"]);
    assert.deepEqual(terms("to the Committee the Harbour Trade ."), ["Harbour Trade"]);
    assert.deepEqual(terms("to the Committee ; on Harbour Trade ."), ["Harbour Trade"]);
    assert.deepEqual(terms("to the Committee on Harbour Trade .", { words: { ...WORDS, tailJoiners: [] } }), ["Harbour Trade"]);
  });

  it("leaves a run defined by the brackets after it, spelt out from a defined acronym, or naming a party's capacity", () => {
    assert.deepEqual(terms('for a Certificate of Analysis ( "COA" ) .'), []);
    assert.deepEqual(terms('for the Food and Drug Administration ( the "FDA" ) .'), []);
    assert.deepEqual(terms('between Harbour Data ( "Buyer" or "HD" ) .'), []);
    assert.deepEqual(terms('for the Proprietary Data ( "including records" ) .'), ["Proprietary Data"]);
    assert.deepEqual(terms("on the Closing ( as defined in the Merger Act ) ."), []);
    assert.deepEqual(terms("sign the Exit Certificate attached hereto ."), []);
    assert.deepEqual(terms("sign the Exit Certificate attached ."), ["Exit Certificate"]);
    assert.deepEqual(terms("sign the Exit Certificate attached heretofore ."), ["Exit Certificate"]);
    assert.deepEqual(terms("keep the Proprietary Data attached hereto ."), ["Proprietary Data"]);
    assert.deepEqual(terms("sign the Exit Certificate attached hereto .", { words: { ...WORDS, attachedCues: [] } }), ["Exit Certificate"]);
    assert.deepEqual(terms("for the Proprietary Data ( see below ) ."), ["Proprietary Data"]);
    assert.deepEqual(terms("for the Proprietary Data (PD) ."), []);
    assert.deepEqual(terms("for the Statement of Work (SOW) ."), []);
    assert.deepEqual(terms("for the Statement of Work (SW) ."), []);
    assert.deepEqual(terms("for the Proprietary Data (PII) ."), ["Proprietary Data"]);
    assert.deepEqual(terms("for the Proprietary Data (PD"), ["Proprietary Data"]);
    assert.deepEqual(terms("under the Internal Audit Team .", { named: ["IAT"] }), []);
    assert.deepEqual(terms("under the Internal Audit Team ."), ["Internal Audit Team"]);
    assert.deepEqual(terms("Harbour Ltd , as Agent , pays ."), []);
    assert.deepEqual(terms("Harbour Ltd , as the Borrower , pays ."), []);
    assert.deepEqual(terms("treats the data as Agent ."), ["Agent"]);
    assert.deepEqual(terms("when it ends , as Agent , pays ."), ["Agent"]);
  });
});

describe("setApartSpans and namedWords", () => {
  it("finds bold, HTML elements, table rows and list labels, and the words set in quotes or bold", () => {
    const source = '**Fees**. A <b>Hold</b> on "Account," and “**Cover Page**”.\n| a | b |\n- Term: one';
    assert.deepEqual(
      setApartSpans(source).map((span) => source.slice(span.start, span.end)),
      ["**Fees**", "**Cover Page**", "<b>Hold</b>", "| a | b |", "- Term:"],
    );
    assert.deepEqual(namedWords(source), ["Fees", "Cover Page", "Account", "Cover Page"]);
    assert.deepEqual(namedWords(""), []);
  });

  it("names a heading of two or more words run in before its clause's number, and not a one-word one or a sentence", () => {
    assert.deepEqual(namedWords("in writing. Valuation of Interest 39. In the absence"), ["Valuation of Interest"]);
    assert.deepEqual(namedWords("Dissolution of the Joint Venture 36. The Venture"), ["Dissolution of the Joint Venture"]);
    assert.deepEqual(namedWords("in writing. Liquidation 37. On dissolution"), []);
    assert.deepEqual(namedWords("The Company shall pay 39. Then it ends."), []);
  });

  it("finds a clause's run-in caption, at a line's start or after a sentence, and not a sentence", () => {
    const captions = (source: string): string[] => setApartSpans(source).map((span) => source.slice(span.start, span.end).trim());
    assert.deepEqual(captions("5.8 No Representation or Warranty. Neither party makes a promise."), ["5.8 No Representation or Warranty"]);
    assert.deepEqual(captions("It ends. Section 3.8 Compliance with Laws; Permits. (a) Each"), ["Section 3.8 Compliance with Laws; Permits"]);
    assert.deepEqual(captions("(e) Obligation to Terminate Existing Discussions. The Company"), ["(e) Obligation to Terminate Existing Discussions"]);
    assert.deepEqual(captions("1.1 The Supplier shall provide the Services."), []);
    assert.deepEqual(captions("as set out in Section 4.2 Supplier Duties."), []);
    assert.deepEqual(captions("5.8 Warranty.5 more"), []);
  });
});

describe("undefinedTerms", () => {
  const token = (surface: string, pos: string, start: number): Token => ({ surface, pos, span: { start, end: start + surface.length } });
  /** Tokens for a run of [surface, pos] pairs written one after the other from 0. */
  const tokens = (...parts: [string, string][]): Token[] =>
    parts.reduce<Token[]>((all, [surface, pos]) => [...all, token(surface, pos, all.at(-1)?.span.end ?? 0)], []);
  const words = (overrides: Partial<TermWords> = {}): TermWords => ({
    prefixes: ["本", "本件"],
    prefixGroups: [["本", "本件"]],
    selfNouns: ["条", "契約"],
    isQuoted: () => false,
    named: [],
    groupSuffixes: ["等"],
    ...overrides,
  });
  const SOURCE = "本成果物を出す";
  const SENTENCE = tokens(["本", "ADJ"], ["成果", "NOUN"], ["物", "NOUN"], ["を", "ADP"], ["出す", "VERB"]);

  it("reads the prefix and the nouns right after it, and reports each term's first use", () => {
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本業務"], words()), [{ offset: 0, term: "本成果物" }]);
    assert.deepEqual(undefinedTerms(`${SOURCE}${SOURCE}`, [SENTENCE, SENTENCE], ["本業務"], words()).length, 1);
  });

  it("reads nothing where the document defines no term with a prefix, or the prefix is not followed by a noun", () => {
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["対象業務"], words()), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本"], words()), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本人", "本日"], words()), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本人", "本業務"], words()).length, 1);
    const inWord = [token("基", "NOUN", 0), token("本", "ADJ", 1), token("成果", "NOUN", 2)];
    assert.deepEqual(undefinedTerms("基本成果", [inWord], ["本業務"], words()), []);
    const afterSpace = [token("基", "NOUN", 0), token("本", "ADJ", 2), token("成果", "NOUN", 3)];
    assert.deepEqual(undefinedTerms("基 本成果", [afterSpace], ["本業務"], words()), [{ offset: 2, term: "本成果" }]);
    assert.deepEqual(undefinedTerms("本を出す", [tokens(["本", "NOUN"], ["を", "ADP"], ["出す", "VERB"])], ["本業務"], words()), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本業務"], words({ prefixes: [""] })), []);
    assert.deepEqual(undefinedTerms("", [], ["本業務"], words()), []);
  });

  it("stops the term at a gap between nouns", () => {
    const gapped = [token("本", "ADJ", 0), token("成果", "NOUN", 1), token("物", "NOUN", 4)];
    assert.deepEqual(undefinedTerms("本成果 物", [gapped], ["本業務"], words()), [{ offset: 0, term: "本成果" }]);
  });

  it("leaves defined terms, their other-prefix forms, longer and shorter forms, self names and quoted terms", () => {
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本成果物"], words()), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本件成果物"], words()), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本成果"], words()), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本成果物一覧"], words()), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本業務"], words({ selfNouns: ["物"] })), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本業務"], words({ selfNouns: ["成果"] })), []);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本業務"], words({ selfNouns: [""] })).length, 1);
    assert.deepEqual(undefinedTerms(SOURCE, [SENTENCE], ["本業務"], words({ isQuoted: (term) => term === "本成果物" })), []);
  });

  it("takes a named word as defined only where it is a run of nouns somewhere, and a group's mark as a term of its own", () => {
    const longer = tokens(["本", "ADJ"], ["成果", "NOUN"], ["物", "NOUN"], ["提出", "NOUN"], ["後", "NOUN"]);
    const source = "本成果物提出後";
    assert.deepEqual(undefinedTerms(source, [longer], ["本業務"], words({ named: ["本成果物"] })), []);
    assert.deepEqual(undefinedTerms(source, [longer], ["本業務"], words({ named: ["本成果物の納入"] })), [{ offset: 0, term: source }]);
    assert.deepEqual(undefinedTerms(source, [longer], ["本業務"], words({ named: ["本成果品"] })), [{ offset: 0, term: source }]);
    const grouped = tokens(["本", "ADJ"], ["成果", "NOUN"], ["物", "NOUN"], ["等", "NOUN"]);
    assert.deepEqual(undefinedTerms("本成果物等", [grouped], ["本成果物"], words()), [{ offset: 0, term: "本成果物等" }]);
    assert.deepEqual(undefinedTerms("本成果物等", [grouped], ["本成果物"], words({ groupSuffixes: [] })), []);
    assert.deepEqual(undefinedTerms("本成果物等", [grouped], ["本成果物等"], words()), []);
  });
});
