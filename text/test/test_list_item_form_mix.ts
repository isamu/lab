import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { formOf, NO_HEAD_CONTEXT } from "../packages/chaff/src/detectors/list-parallel.ts";
import { itemOwnEnd, itemSentences } from "../packages/chaff/src/detectors/list-item-own.ts";
import { itemLayout } from "../packages/chaff/src/detectors/list-layout.ts";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { Finding, LanguageAdapter, Span } from "../packages/chaff/src/plugin.ts";

// list-item-form-mix: one list whose items do not share a form. Every example is self-written, or shortened from 政府広報オンライン
// (https://www.gov-online.go.jp/, PDL-1.0) where noted.

const RULE = "list-item-form-mix";

const findingsOf = (adapter: LanguageAdapter, source: string, genre = "blog/tech"): Finding[] =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), {}, true, genre).findings.filter((finding) => finding.rule === RULE);

const flagged = (adapter: LanguageAdapter, source: string, genre?: string): string[] =>
  findingsOf(adapter, source, genre).map((finding) => `${finding.variant ?? ""}:${String(finding.values["written"])}`);

const list = (...items: string[]): string => ["# 題", "", ...items.map((item) => "- " + item), ""].join("\n");

/** The form of the only item in a one-item list, as the detector reads it. */
const formOfItem = (adapter: LanguageAdapter, axis: "ending" | "head", item: string): string | undefined => {
  const doc = buildDocument("t.md", `- ${item}\n`, adapter);
  const span = doc.lists[0]?.itemSpans[0];
  return span === undefined ? undefined : formOf(axis, itemSentences(doc, span), adapter.id);
};

before(async () => {
  await ja.prepare?.({ pos: true });
  await en.prepare?.({ pos: true });
});

describe("formOf: how an item ends (Japanese)", () => {
  const cases: readonly (readonly [string, string | undefined])[] = [
    ["申込書を出します。", "sentence"],
    ["支払いを済ませる", "sentence"],
    ["画面が速い", "sentence"],
    ["期限は月末", "phrase"],
    ["発売はまだ先", undefined],
    ["発売はまだ先 [^1]", undefined],
    ["書類を確認すること", "phrase"],
    ["書類を確認すること。", undefined],
    ["現金を置かないこと。", undefined],
    ["いずれかであること。", undefined],
    ["大事なこと。", "phrase"],
    ["書類を提出したこと。", "phrase"],
    ["書類を確認すること（詳細は別紙）。", undefined],
    ["書類を確認すること（詳細は別紙）", "phrase"],
    ["元気ないけど、大丈夫？（声かけの例）", "sentence"],
    ["元気ないけど、大丈夫？", "sentence"],
    ["何か力になれることはない?", "sentence"],
    ["大丈夫", "phrase"],
    ["書類を出すこと。期限を守ること。", "sentence"],
    ["手数料の支払い", "phrase"],
    ["健康診断書（3か月以内に受診したものに限る）", "name"],
    ["健康診断書の写し（3か月以内に受診したものに限る）", "phrase"],
    ["書類を出す（郵送でもよい）", "sentence"],
    ["東京や大阪など", undefined],
  ];
  cases.forEach(([item, form]) => {
    it(`${item} → ${String(form)}`, () => assert.equal(formOfItem(ja, "ending", item), form));
  });
  it("has no head axis", () => assert.equal(formOfItem(ja, "head", "申込書を出します。"), undefined));
});

describe("formOf: how an item ends and opens (English)", () => {
  const endings: readonly (readonly [string, string | undefined])[] = [
    ["The team writes the docs.", "sentence"],
    ["Run the tests. Then deploy.", "sentence"],
    ["Fast startup", "phrase"],
    ["Smaller downloads", "phrase"],
    ["Running tests is easy", undefined],
    ["Fast startup.", undefined],
    ["Text that is at least 11pt", "phrase"],
    ["Text that the user types", "phrase"],
    ["A base layer that wicks moisture", "phrase"],
    ["Black text on a white background to ensure contrast", "phrase"],
    ["Bulleted or numbered lists using the list tools", "phrase"],
    ["The server is down", undefined],
    ["Fixed the broken link", undefined],
    ["Authoring tools (e.g. Captivate, Go Animate, etc.)", undefined],
    ["Staff who are assessed as ready are eligible", undefined],
    ["Shelter – a charity who offer advice.", undefined],
    ["The Law Society – to find a lawyer.", undefined],
  ];
  endings.forEach(([item, form]) => {
    it(`ending: ${item} → ${String(form)}`, () => assert.equal(formOfItem(en, "ending", item), form));
  });
  const heads: readonly (readonly [string, string | undefined])[] = [
    ["Install the package", "verb"],
    ["Running the tests", undefined],
    ["Generated files in the folder", undefined],
    ["The configuration file", "noun"],
    ["Smaller downloads", "noun"],
    ["Fast startup", undefined],
    ["Cover Letter", undefined],
    ["Design the courseware", "verb"],
    ["Design documents", undefined],
  ];
  heads.forEach(([item, form]) => {
    it(`head: ${item} → ${String(form)}`, () => assert.equal(formOfItem(en, "head", item), form));
  });
});

describe("itemSentences: an item's own text, without a list nested in it", () => {
  it("leaves out the nested items", () => {
    const doc = buildDocument("t.md", "- Install the package\n  - first nested\n  - second nested\n- Run it\n", en);
    const outer = doc.lists.find((entry) => entry.itemSpans.length === 2);
    const first = outer?.itemSpans[0];
    assert.ok(first !== undefined);
    assert.deepEqual(
      itemSentences(doc, first).map((sentence) => sentence.text),
      ["Install the package"],
    );
  });
});

describe("list-item-form-mix: the minority form in one list", () => {
  it("reports a sentence among noun phrases (ja)", () =>
    assert.deepEqual(flagged(ja, list("申込書の記入", "本人確認書類の用意", "手数料を払う")), ["ending-sentence:手数料を払う"]));

  it("does not compare a ※ note set as an item with the items it notes (ja)", () =>
    assert.deepEqual(
      flagged(ja, list("（１）郵送　東京都千代田区の受付窓口", "（２）電子メールの受付窓口", "※電話によるご意見はお受けできませんので、ご了承ください。")),
      [],
    ));

  it("still compares items that all open with ※ among themselves (ja)", () =>
    assert.deepEqual(flagged(ja, list("※申込書の記入", "※本人確認書類の用意", "※手数料を払う")), ["ending-sentence:※手数料を払う"]));

  it("does not judge the titles of a dated list of notices, cited as they were published (ja)", () =>
    assert.deepEqual(
      flagged(
        ja,
        list(
          "令和6年8月23日説明会の日程の公表",
          "令和6年8月2日講演会『暮らしを守るために』を開催します",
          "令和6年7月31日募集の基準の改定",
          "令和6年5月31日改正規則の公布",
        ),
      ),
      [],
    ));

  it("still judges dated items that are sentences of the writer's own (ja)", () =>
    assert.deepEqual(flagged(ja, list("令和6年8月23日に申込書を記入する", "令和6年8月24日に本人確認書類を用意する", "令和6年8月25日に手数料の支払い")), [
      "ending-phrase:令和6年8月25日に手数料の支払い",
    ]));

  it("reports a noun phrase among sentences (ja)", () =>
    assert.deepEqual(flagged(ja, list("毎朝ログを確認する", "週に一度バックアップを取る", "月末の請求書の発行")), ["ending-phrase:月末の請求書の発行"]));

  it("does not judge a noun an adverb leads, a predicate with its copula left off, among sentences (ja)", () =>
    assert.deepEqual(flagged(ja, list("日時と場所が決まりました", "発表をすぐ公募します", "スポンサーを募ります", "チケットの発売はまだ先")), []));

  it("reads a sentence followed by 等 or など, saying the list goes on, by its predicate (ja)", () => {
    assert.deepEqual(flagged(ja, list("金品を隠される", "仲間外れにされる", "持ち物に落書きをされる", "携帯電話で嫌なことをされる 等")), []);
    assert.deepEqual(flagged(ja, list("金品を隠される", "仲間外れにされる", "持ち物に落書きをされる", "携帯電話で嫌なことをされるなど")), []);
  });

  it("still reads a noun, or a verb's stem used as a noun, followed by 等 as a phrase (ja)", () => {
    assert.deepEqual(flagged(ja, list("金品を隠される", "仲間外れにされる", "持ち物に落書きをされる", "携帯電話での誹謗中傷 等")), [
      "ending-phrase:携帯電話での誹謗中傷 等",
    ]);
    assert.deepEqual(flagged(ja, list("協定に基づく復旧工事の実施", "物資の備蓄状況の公表", "復旧のための土地の立入り等")), []);
  });

  it("reports a noun-first item among verb-first ones (en)", () =>
    assert.deepEqual(flagged(en, list("Install the command-line tool", "Create an account on the website", "The configuration file in your home folder")), [
      "head-noun:The configuration file in your home folder",
    ]));

  it("reports a sentence among phrases (en)", () =>
    assert.deepEqual(flagged(en, list("Faster downloads", "Smaller files", "The settings page has been redesigned.")), [
      "ending-sentence:The settings page has been redesigned.",
    ]));

  it("reports a sentence among phrases when it opens in lower case with its subject and has no full stop (en)", () => {
    const items = ["a packed lunch", "a bottle of water", "a warm hat", "you will also need a change of clothes, because the kayaks are wet"];
    assert.deepEqual(flagged(en, list(...items)), ["ending-sentence:you will also need a change of clothes, because the kayaks are wet"]);
    assert.deepEqual(flagged(en, list("a packed lunch", "a bottle of water", "a warm hat", "your swimming costume")), []);
  });

  it("says how many items are in the minority, of how many", () => {
    const finding = findingsOf(ja, list("申込書の記入", "本人確認書類の用意", "手数料を払う"))[0];
    assert.equal(finding?.values["count"], 1);
    assert.equal(finding?.values["of"], 3);
    assert.equal(finding?.line, 5);
  });

  it("does not count 〜すること。 against 〜しない。, and reads a question as a sentence (ja)", () => {
    // 政府広報オンライン「住まいの防犯対策」(PDL-1.0) を縮めたもの。
    const instructions = list(
      "鍵を他人に「見せない」「渡さない」、写真で「写さない」。",
      "現金を置かないこと。在宅状況を聞かれても答えないこと。",
      "不審を感じたら110番通報すること。",
    );
    assert.deepEqual(flagged(ja, instructions), []);
    const questions = list(
      "眠れてますか？",
      "どうしたの？何だか辛そうだけど・・・",
      "何か悩んでる？よかったら、話して。",
      "なんか元気ないけど、大丈夫？",
      "何か力になれることはない？",
    );
    assert.deepEqual(flagged(ja, questions), []);
  });

  it("counts a 〜すること。 item on neither side: labels among requirements are not a mix, a sentence among phrases still is (ja)", () => {
    const labelled = list("（1）定義", "用語の意味を定めること。", "（2）基本理念", "国が施策を進めること。", "施策を総合的に行うこと。");
    assert.deepEqual(flagged(ja, labelled), []);
    const mixed = list("申込書の記入", "本人確認書類の用意", "書類を確認すること。", "手数料の支払い", "期限を守ること。", "窓口で手数料を払う");
    assert.deepEqual(flagged(ja, mixed), ["ending-sentence:窓口で手数料を払う"]);
  });

  it("does not report a list in one form", () => assert.deepEqual(flagged(ja, list("申込書の記入", "本人確認書類の用意", "手数料の支払い")), []));

  it("does not report a list of two", () => assert.deepEqual(flagged(ja, list("申込書の記入", "手数料を払う")), []));

  it("does not report a list that uses both forms evenly", () =>
    assert.deepEqual(flagged(ja, list("申込書の記入", "本人確認書類を用意する", "手数料の支払い", "結果を待つ")), []));

  it("does not judge labelled items, one-word items or items with code", () => {
    assert.deepEqual(flagged(ja, list("期限：月末", "申込書の記入", "本人確認書類の用意", "手数料を払う。")), ["ending-sentence:手数料を払う。"]);
    assert.deepEqual(flagged(en, list("Resume", "Install the tool", "Create an account")), []);
    assert.deepEqual(flagged(ja, list("`npm install` を実行する", "申込書の記入", "本人確認書類の用意")), []);
  });

  it("does not judge a labelled item or a one-word item, which would otherwise be the odd one", () => {
    assert.deepEqual(flagged(ja, list("申込書を出す", "書類を送る", "結果を待つ", "期限：月末")), []);
    assert.deepEqual(flagged(ja, list("申込書を出す", "書類を送る", "結果を待つ", "完了")), []);
  });

  it("does not report a list that is one sentence split into items", () =>
    assert.deepEqual(flagged(en, `# T\n\nYou must give:\n\n- your full name,\n- the address of your office, And\n- you sign the form.\n`), []));

  it("does not report a quoted list", () => assert.deepEqual(flagged(ja, "# 題\n\n> - 申込書の記入\n> - 本人確認書類の用意\n> - 手数料を払う\n"), []));

  it("does not run in minutes or a contract", () => {
    const source = list("申込書の記入", "本人確認書類の用意", "手数料を払う");
    assert.deepEqual(flagged(ja, source, "business/meeting-notes"), []);
    assert.deepEqual(flagged(ja, source, "legal/contract"), []);
  });
});

describe("list-item-form-mix: an imperative or a compound noun the tagger misreads at the start of an item (en)", () => {
  const heads: readonly (readonly [string, string | undefined])[] = [
    ["Open the console and sign in.", "verb"],
    ["Press the power button", "verb"],
    ["Toggle the switch", "verb"],
    ["Click Save and wait", "verb"],
    ["Click fraud detection", "noun"],
    ["Clean up after closing", undefined],
    ["Bake in the oven for 40 minutes.", undefined],
    ["Free of charge", undefined],
    ["Washing machine space inside the unit", undefined],
    ["Running the tests", undefined],
    ["The configuration of the server", "noun"],
    ["Separate bathroom and toilet", "noun"],
    ["Agreed terms", undefined],
    ["Freed records", undefined],
    ["Proceed to checkout", "verb"],
    ["The report to review", "noun"],
    ["Report, review and close tickets", "verb"],
  ];
  heads.forEach(([item, form]) => {
    it(`head: ${item} → ${String(form)}`, () => {
      const doc = buildDocument("t.md", `- ${item}\n`, en);
      const span = doc.lists[0]?.itemSpans[0];
      assert.ok(span !== undefined);
      assert.equal(formOf("head", itemSentences(doc, span), "en", { ...NO_HEAD_CONTEXT, instructionVerbs: new Set(["click"]) }), form);
    });
  });

  it("does not report a list of steps whose last one opens with a misread imperative", () =>
    assert.deepEqual(
      flagged(en, list("Greet guests and take their orders", "Serve coffee and pastries", "Take payments at the register", "Clean up after closing")),
      [],
    ));

  it("does not report a list of steps opened by Open, Select and Click", () =>
    assert.deepEqual(
      flagged(
        en,
        list("Open the console and sign in.", "Select the backup on the Backups screen.", "Click Verify and wait until it is done.", "Click Restore and wait."),
      ),
      [],
    ));

  it("does not report a compound noun among noun phrases", () =>
    assert.deepEqual(
      flagged(en, list("Separate bathroom and toilet", "Fitted kitchen with a hob", "Washing machine space inside the unit", "Two air conditioners")),
      [],
    ));

  it("still reports a noun phrase among imperatives", () =>
    assert.deepEqual(
      flagged(en, list("Install the app on your phone", "Open the app and sign in", "Click Settings and choose a plan", "The configuration of the server")),
      ["head-noun:The configuration of the server"],
    ));

  it("still reports an imperative among noun phrases", () =>
    assert.deepEqual(
      flagged(
        en,
        list(
          "Separate bathroom and toilet",
          "Fitted kitchen with a hob",
          "Two air conditioners",
          "Entry phone and parcel lockers",
          "Open the window every morning",
        ),
      ),
      ["head-verb:Open the window every morning"],
    ));
});

describe("list-item-form-mix: words whose part of speech the tagger gets wrong at an item's start (en)", () => {
  it("reads a series opening with a verb the tagger takes for a noun as verbs (Scope, estimate and describe)", () =>
    assert.deepEqual(
      flagged(
        en,
        list(
          "Write clear design notes for the team.",
          "Scope, estimate and describe the work for each release.",
          "Instrument, monitor and profile the service in production.",
          "Review the changes other people send.",
          "Keep the build fast.",
          "Lead the weekly planning call.",
        ),
      ),
      [],
    ));

  it("reads a series that an object follows as verbs (Dry and lube the chain), and one a noun follows as a noun phrase", () => {
    const steps = ["Rinse your bike with plain water.", "Check your brake pads regularly.", "Wipe the frame after each ride."];
    assert.deepEqual(flagged(en, list(...steps, "Dry and lube the chain at least once a week.")), []);
    assert.deepEqual(flagged(en, list(...steps, "Dry and dusty roads wear the chain.")), ["head-noun:Dry and dusty roads wear the chain."]);
  });

  it("does not read a series that ends in a preposition as verbs (text, email, or from an app)", () => {
    const items = ["something you know, like a passcode", "something you have, like a code you get by text, email, or from an app", "something you are"];
    assert.deepEqual(flagged(en, list(...items)), []);
  });

  it("still reads a series of nouns as a noun phrase among imperatives", () =>
    assert.deepEqual(
      flagged(en, list("Write clear design notes", "Review the changes other people send", "Keep the build fast", "Apples, oranges and pears")),
      ["head-noun:Apples, oranges and pears"],
    ));

  it("reads Partner as a verb before a preposition, and as a noun before a noun", () => {
    assert.deepEqual(
      flagged(
        en,
        list("Lead the weekly planning call", "Partner with the support team on hard cases", "Write the release notes", "Answer questions from users"),
      ),
      [],
    );
    assert.deepEqual(
      flagged(en, list("Lead the weekly planning call", "Write the release notes", "Answer questions from users", "Partner organisations in other cities")),
      ["head-noun:Partner organisations in other cities"],
    );
  });

  it("does not judge Secure or Open before a bare noun or a name, which may be an adjective", () => {
    assert.deepEqual(
      flagged(en, list("Initial installation of the servers", "Data lifecycle management", "Migration between platforms", "Secure configuration")),
      [],
    );
    assert.deepEqual(flagged(en, list("Open Time Off in the chat app", "Select the days you will be away", "Press Submit and wait")), []);
  });

  it("still reads Secure before an article as a verb among noun phrases", () =>
    assert.deepEqual(
      flagged(en, list("Initial installation of the servers", "Data lifecycle management", "Migration between platforms", "Secure the database server")),
      ["head-verb:Secure the database server"],
    ));

  it("does not judge a gerund among noun phrases or among imperatives", () => {
    assert.deepEqual(flagged(en, list("Doctor and dentist visits", "Mental health care", "Recovering from an illness", "Any other health need")), []);
    assert.deepEqual(flagged(en, list("Write the release notes", "Answer questions from users", "Reviewing the changes other people send")), []);
  });

  it("judges a gerund with its object among enough imperatives, and not among noun phrases", () => {
    const duties = list(
      "Building a search page for the shop",
      "Improve the indexing of new items",
      "Own the speed of the search",
      "Write the guides for the team",
      "Answer questions from users",
    );
    assert.deepEqual(flagged(en, duties), ["head-gerund:Building a search page for the shop"]);
    const things = list(
      "Doctor and dentist visits",
      "Mental health care",
      "Building a search page for the shop",
      "Any other health need",
      "Dental cover for children",
    );
    assert.deepEqual(flagged(en, things), []);
  });

  it("does not judge a gerund that is the subject of its item's own verb: the item is a sentence", () => {
    const tips = list(
      "Write the release notes",
      "Answer questions from users",
      "Check the build before lunch",
      "Keeping a tidy desk takes care from everyone",
      "Thank the people who help",
    );
    assert.deepEqual(flagged(en, tips), []);
  });

  it("reads you're as opening with its subject, as you love does", () => {
    assert.deepEqual(flagged(en, list("you're patient and explain things well", "you love solving new problems", "you enjoy working with people")), []);
    assert.deepEqual(flagged(en, list("Explain things well", "Solve new problems", "Help the people you work with", "you're patient with them")), [
      "head-noun:you're patient with them",
    ]);
  });

  it("does not judge an -ed word before a bare noun, as it does not judge a participle", () => {
    assert.deepEqual(flagged(en, list("structured data for reports", "improved tracking of orders", "decreased use of paper", "faster access to records")), []);
    assert.deepEqual(
      flagged(
        en,
        list("Leaked records of customers", "Successful attacks on the mail server", "Denial of service attacks", "Unauthorized access to the network"),
      ),
      [],
    );
  });

  it("does not judge a plural the tagger reads as a verb it cannot take back to a base form", () =>
    assert.deepEqual(
      flagged(
        en,
        list("Shipping something of no value", "An excuse to skip the planning", "Revisions you don't ship or publish", "An excuse to set tight timelines"),
      ),
      [],
    ));

  it("does not judge a verb that the same list uses as a noun, unless an object follows it", () => {
    assert.deepEqual(flagged(en, list("redundancy pay", "pay during your notice period", "holiday pay", "sick pay")), []);
    assert.deepEqual(flagged(en, list("redundancy pay", "holiday pay", "sick pay", "pay the invoice by Friday")), ["head-verb:pay the invoice by Friday"]);
  });
});

describe("a note line under a list is not part of its last item", () => {
  const withNote = (...lines: string[]): string => ["# 題", "", ...lines, ""].join("\n");

  it("reads the last item up to an unindented ※ line under it", () => {
    const source = withNote("- 登録申込書の原本", "- 資格を証明する書類（写し）", "- 運転免許証（写し）", "※提出した書類は返却できません。");
    assert.deepEqual(flagged(ja, source), []);
    const english = withNote(
      "- Your current passport",
      "- Two passport photographs",
      "- One certified copy of your current driving licence",
      "Note: we do not return the documents you send.",
    );
    assert.deepEqual(flagged(en, english), []);
  });

  it("still reads a line under the item without a note lead as part of it, and an item that is a sentence", () => {
    const source = withNote("- 登録申込書の原本", "- 資格を証明する書類（写し）", "- 運転免許証（写し）", "提出した書類は返却できません。");
    assert.deepEqual(flagged(ja, source), ["ending-sentence:運転免許証（写し）\n提出した書類は返却できません。"]);
    assert.deepEqual(flagged(ja, list("登録申込書の原本", "資格を証明する書類（写し）", "運転免許証は写しを出します。")), [
      "ending-sentence:運転免許証は写しを出します。",
    ]);
  });

  it("ends the item before the note line only when the line opens with the lead, unindented", () => {
    const source = "- 運転免許証（写し）\n※返却しません。\n";
    const item = { start: 0, end: source.length - 1 };
    assert.equal(itemOwnEnd(source, item, ["※"]), source.indexOf("\n"));
    assert.equal(itemOwnEnd(source, item, []), item.end);
    assert.equal(itemOwnEnd(source, item, [""]), item.end);
    const indented = "- 運転免許証（写し）\n  ※返却しません。\n";
    assert.equal(itemOwnEnd(indented, { start: 0, end: indented.length - 1 }, ["※"]), indented.length - 1);
    const inline = "- 運転免許証（写し）※返却しません。\n";
    assert.equal(itemOwnEnd(inline, { start: 0, end: inline.length - 1 }, ["※"]), inline.length - 1);
  });
});

describe("list-item-form-mix: a title split by its own mark, and items that are paragraphs", () => {
  it("reads a title holding ! ? or 。 then a dash and a label by the label; any other item of several sentences is a sentence", () => {
    assert.equal(formOfItem(ja, "ending", "走れ!メロス ― 三鷹市"), "phrase");
    assert.equal(formOfItem(ja, "ending", "それでも町は回っている。 ― 横浜市"), "phrase");
    assert.equal(formOfItem(ja, "ending", "申込書を出す。期限を守る。"), "sentence");
    assert.equal(formOfItem(en, "ending", "Hello! The Musical – Leeds"), "phrase");
    assert.equal(formOfItem(en, "ending", "Run the tests. Then deploy."), "sentence");
    assert.equal(formOfItem(en, "ending", "The route is marked in blue. A map at the end"), "sentence");
    assert.equal(formOfItem(ja, "ending", "年ごとに差がある。英語だけの年とそれ以降"), "sentence");
  });

  it("reads the last item up to an unindented line under it that opens with a bracket, a note on the whole list", () => {
    const titles = ["坊っちゃん ― 松山市", "走れ!メロス ― 三鷹市", "銀河鉄道の夜 ― 花巻市", "吾輩は猫である ― 東京都"];
    assert.deepEqual(flagged(ja, `${list(...titles)}（順不同）\n`), []);
    assert.deepEqual(flagged(ja, `${list(...titles.slice(0, 3), "吾輩は猫である ― 東京都。駅から歩けます。")}（順不同）\n`), [
      "ending-sentence:吾輩は猫である ― 東京都。",
    ]);
  });

  it("does not report a list of work titles and places, one of which holds a mark", () => {
    assert.deepEqual(flagged(ja, list("走れ!メロス ― 三鷹市", "坊っちゃん ― 松山市", "銀河鉄道の夜 ― 花巻市", "吾輩は猫である ― 東京都")), []);
    assert.deepEqual(flagged(ja, list("坊っちゃん ― 松山市", "それでも町は回っている。 ― 横浜市", "銀河鉄道の夜 ― 花巻市", "吾輩は猫である ― 東京都")), []);
  });

  it("still reports a closed sentence among titles", () =>
    assert.deepEqual(flagged(ja, list("坊っちゃん ― 松山市", "銀河鉄道の夜 ― 花巻市", "吾輩は猫である ― 東京都", "どの町も駅から歩いて回れます。")), [
      "ending-sentence:どの町も駅から歩いて回れます。",
    ]));

  it("does not read the opening word of items that are each a paragraph of several sentences", () =>
    assert.deepEqual(
      flagged(
        en,
        list(
          "The old harbour lies to your left. Fishing boats still tie up here.",
          "The path climbs past a small chapel. Its bell rings at noon.",
          "Cross the bridge and turn right. A cafe sits at the corner.",
        ),
      ),
      [],
    ));

  it("does not read the noun opening of a numbered step that says what happens and then gives the order (en)", () => {
    const steps = ["Open the lid by pressing the button.", "Remove the empty core.", "Put the new roll in with the shiny side up."];
    const numbered = (last: string): string => ["# 題", "", ...[...steps, last].map((item, index) => `${String(index + 1)}. ${item}`), ""].join("\n");
    assert.deepEqual(flagged(en, numbered("The printer will feed one blank label. Throw that label away.")), []);
    assert.deepEqual(flagged(en, numbered("The printer will feed one blank label. It lines itself up.")), ["head-noun:The printer will feed one blank label."]);
    const tips = ["Ask questions rather than make statements.", "Avoid selective ownership of code.", "Be humble about what you know."];
    assert.deepEqual(flagged(en, list(...tips, "There is often more than one way to a solution. Discuss tradeoffs.")), [
      "head-noun:There is often more than one way to a solution.",
    ]);
  });

  it("still reads the opening word when one item is a single sentence", () =>
    assert.deepEqual(flagged(en, list("Install the command-line tool", "Create an account on the website", "The configuration file in your home folder")), [
      "head-noun:The configuration file in your home folder",
    ]));
});

describe("list-item-form-mix: names, glossed terms and flattened groups (ja)", () => {
  it("counts a name (a page or a form, nouns alone) with the phrases but never reports it", () => {
    const steps = ["申請書を窓口で受け取る", "必要事項を書き込んで提出する", "控えを大切に保管する"];
    assert.deepEqual(flagged(ja, list(...steps.slice(0, 2), "申請書様式（市ホームページ）", ...steps.slice(2))), []);
    assert.deepEqual(flagged(ja, list(...steps, "市民課の窓口案内")), ["ending-phrase:市民課の窓口案内"]);
  });

  it("still reports a compound that ends in a verbal noun (各種ライブラリ更新): an act, not a name", () =>
    assert.deepEqual(flagged(ja, list("画面の表示を速くした", "設定を保存できるようにした", "検索の結果を並べ替えられるようにした", "各種ライブラリ更新")), [
      "ending-phrase:各種ライブラリ更新",
    ]));

  it("does not read a term followed by its gloss as a sentence", () => {
    const parts = ["使う言葉の取り決め。", "送り手の名前。", "受け手の名前。"];
    assert.deepEqual(flagged(ja, list(...parts, "本文長。本文が何文字あるかを示します。")), []);
    assert.deepEqual(flagged(ja, list(...parts, "本文が何文字あるかを示します。")), ["ending-sentence:本文が何文字あるかを示します。"]);
  });

  it("compares the steps under each label of a flattened nested list, and not the labels", () => {
    const grouped = [
      "# 題",
      "",
      "- 台所での注意",
      "",
      "- 火を使うときはそばを離れない",
      "- 鍋の取っ手を内側に向けておく",
      "- 包丁は使ったらすぐにしまう",
      "",
      "- 浴室での注意",
      "",
      "- 入浴の前に浴室を暖めておく",
      "- 湯の温度を手で確かめる",
      "- 床が濡れていたら拭いておく",
      "",
    ].join("\n");
    assert.deepEqual(flagged(ja, grouped), []);
    assert.deepEqual(flagged(ja, grouped.replace("- 湯の温度を手で確かめる", "- 湯の温度の確認")), ["ending-phrase:湯の温度の確認"]);
  });

  it("still compares the whole list when only one lone item leads into a run", () => {
    const leadIn = [
      "# 題",
      "",
      "- 荷物は必ず手元に置くこと。機内での決まりは次のとおりです。",
      "",
      "- 座席での充電は禁止",
      "- 通路に荷物を置かない",
      "",
      "- 離着陸の間は電源を切ってください。",
      "- 非常口の前には荷物を置かないでください。",
      "- 棚に入れる荷物は一人一つまでです。",
      "",
    ].join("\n");
    assert.deepEqual(flagged(ja, leadIn), ["ending-phrase:座席での充電は禁止"]);
  });
});

describe("itemLayout: groups and heads from the blank lines between items", () => {
  const spansOf = (source: string): Span[] => buildDocument("t.md", source, en).lists[0]?.itemSpans.slice() ?? [];
  const texts = (source: string, spans: readonly Span[]): string[] => spans.map((span) => source.slice(span.start, span.end).trim());

  it("splits at two or more lone items before a run", () => {
    const source = "- Kitchen\n\n- one\n- two\n\n- Bathroom\n\n- three\n- four\n";
    const layout = itemLayout(source, spansOf(source));
    assert.deepEqual(
      layout.groups.map((group) => texts(source, group)),
      [
        ["- one", "- two"],
        ["- three", "- four"],
      ],
    );
    assert.deepEqual(texts(source, layout.heads), ["- Kitchen", "- Bathroom"]);
  });

  it("keeps a tight list, a loose list and a list with one lead-in whole", () => {
    ["- a\n- b\n- c\n", "- a\n\n- b\n\n- c\n", "- lead\n\n- a\n- b\n\n- c\n"].forEach((source) => {
      const spans = spansOf(source);
      assert.deepEqual(itemLayout(source, spans).groups, [spans]);
    });
  });
});

describe("list-item-form-mix: openings that are neither form (en)", () => {
  const rules = ["Buy something every couple of hours.", "Give up the big table.", "Leave during the lunch rush."];

  it("does not read a prohibition (No calls.) as a noun phrase", () => {
    assert.deepEqual(flagged(en, list(...rules, "No calls.")), []);
    assert.deepEqual(flagged(en, list(...rules, "The calls go outside.")), ["head-noun:The calls go outside."]);
  });

  it("reads an instruction after an opening clause with its own subject (Next time you …, let …)", () => {
    const steps = ["Pick one app and install it.", "Choose a strong master password.", "Start with your email account."];
    assert.deepEqual(flagged(en, list(...steps, "Next time you sign in, let the app save the password.")), []);
    assert.deepEqual(flagged(en, list(...steps, "Next time you sign in, the app will offer to save it.")), [
      "head-noun:Next time you sign in, the app will offer to save it.",
    ]);
  });

  it("does not take a clause after the main verb for an opener (We show X when we …, get …)", () =>
    assert.deepEqual(
      flagged(
        en,
        list(
          "We show care when we listen first.",
          "We show trust when we share our plans.",
          "We show speed when we ship the smallest useful thing, get feedback and improve it.",
        ),
      ),
      [],
    ));

  it("does not read the opening word of a question", () => {
    assert.deepEqual(flagged(en, list("What training do crews need?", "Which records are kept today?", "Do you have any other comments?")), []);
    assert.deepEqual(flagged(en, list("Faster downloads", "Smaller files", "Review the settings page")), ["head-verb:Review the settings page"]);
  });

  it("reads a hyphenated head before a noun as a compound adjective, and before an object as a verb", () => {
    const avoid = ["Passive voice", "Technical jargon and unfamiliar terms", "References to shape or color"];
    assert.deepEqual(flagged(en, list(...avoid, "Run-on sentences and long paragraphs")), []);
    assert.deepEqual(flagged(en, list(...avoid, "Double-click the icon to open it")), ["head-verb:Double-click the icon to open it"]);
  });

  it("reads a noun phrase with a relative clause, an infinitive or a participle as a phrase, so the odd sentence is the one reported", () => {
    const fonts = ["Standard sans-serif fonts such as Arial or Helvetica", "Text that is at least 11pt", "Black text on a white background to ensure contrast"];
    assert.deepEqual(flagged(en, list(...fonts, "Bulleted lists using the list tools", "Text that is left aligned. Full justification should be avoided.")), [
      "ending-sentence:Text that is left aligned.",
    ]);
  });

  it("reads the verb of a relative clause as the noun phrase's when a word the tagger misreads comes before it", () => {
    const clothes = ["A **windproof outer layer**. A light rain jacket often works well.", "**Gloves** are a must. Cold hands are no fun."];
    assert.deepEqual(flagged(en, list("A **base layer** that wicks moisture", ...clothes, "A thin **hat or headband** that fits under your helmet")), []);
  });

  it("does not judge an item whose words go on into a link after its last sentence", () => {
    const fields = ["Names of travellers\n  [What if this changes?](#changes)", "Start and end dates\n  [What if I am extending travel?](#extending)"];
    assert.deepEqual(flagged(en, list(...fields, "Dates I am away\n  [What if I am staying longer?](#longer)", "A brief description of work to be done")), []);
  });

  it("does not judge an item wholly in bold, the label of the items after it", () =>
    assert.deepEqual(
      flagged(en, list("Ships the release on time.", "Writes the tests first.", "Reviews each change.", "**Nice to have**", "Knows the build tools well.")),
      [],
    ));

  it("compares the items after one ending in a colon among themselves, as a nested list flattened into the outer one", () => {
    const rules = [
      "Staff on probation may not apply. A manager can make an exception.",
      "Staff with a warning cannot apply.",
      "Leave lasts six months. Exceptions to this:",
    ];
    assert.deepEqual(flagged(en, list(...rules, "Business needs (a new team)", "Transfers driven by the business", "Twelve months in the role")), []);
  });
});
