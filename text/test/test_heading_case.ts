import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { isTitleCase, minorityCase, pageTitleOf, separateTitlesOf, withoutLeadingLabel } from "../packages/chaff/src/detectors/heading-case.ts";
import { namesWrittenMidSentence } from "../packages/chaff/src/detectors/heading-names.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

const RULES = loadRules("en");
const RULE = "title-case-consistency";

const quotesFor = (source: string): string[] =>
  runRules(buildDocument("t.md", source, en), RULES, {}, true, "business/report")
    .findings.filter((finding) => finding.rule === RULE)
    .map((finding) => finding.quote);

const at = (...depths: number[]): { depth: number; index: number }[] => depths.map((depth, index) => ({ depth, index }));

describe("pageTitleOf", () => {
  it("最初の見出しが深さ 1 で、深さ 1 がほかに無ければ題名", () => {
    assert.equal(pageTitleOf(at(1, 2, 2, 3))?.index, 0);
  });

  it("見出しより前の導入部（深さ 0）は数えない", () => {
    assert.equal(pageTitleOf(at(0, 1, 2, 2))?.index, 1);
  });

  it("深さ 1 の見出しだけの文書でも、1 つなら題名", () => {
    assert.equal(pageTitleOf(at(1))?.index, 0);
  });

  it("深さ 1 が 2 つ以上あると、題名か章かを決められない", () => {
    assert.equal(pageTitleOf(at(1, 2, 1, 2)), undefined);
    assert.equal(pageTitleOf(at(1, 1, 1)), undefined);
  });

  it("最初の見出しが深さ 2 なら題名は無い。後ろにある深さ 1 は題名ではない", () => {
    assert.equal(pageTitleOf(at(2, 2, 2)), undefined);
    assert.equal(pageTitleOf(at(2, 1, 2)), undefined);
    assert.equal(pageTitleOf(at(0, 6, 1, 2)), undefined);
  });

  it("見出しが無ければ題名は無い", () => {
    assert.equal(pageTitleOf([]), undefined);
    assert.equal(pageTitleOf(at(0)), undefined);
  });
});

describe("separateTitlesOf", () => {
  it("深さ 1 が 2 つ以上あれば、深さ 1 のすべて", () => {
    assert.deepEqual(
      separateTitlesOf(at(1, 2, 1, 2)).map((section) => section.index),
      [0, 2],
    );
    assert.deepEqual(
      separateTitlesOf(at(0, 1, 1, 1)).map((section) => section.index),
      [1, 2, 3],
    );
  });

  it("深さ 1 が 1 つ以下なら無い", () => {
    assert.deepEqual(separateTitlesOf(at(1, 2, 2)), []);
    assert.deepEqual(separateTitlesOf(at(2, 2, 3)), []);
    assert.deepEqual(separateTitlesOf(at(0)), []);
    assert.deepEqual(separateTitlesOf([]), []);
  });
});

describe("title-case-consistency と題名", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: Title Case の題名と sentence case の節（CDC）", () => {
    const source = [
      "# Carbon Monoxide Poisoning Basics",
      "## What it is\n\nText.",
      "## Risk factors\n\nText.",
      "## Reducing risk\n\nText.",
      "### Portable generators\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("valid: sentence case の題名と Title Case の節", () => {
    const source = ["# How we rebuilt the booking sheet", "## Why It Broke\n\nText.", "## What We Changed\n\nText.", "## Next Steps\n\nText."].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("valid: 題名の前に導入部があっても題名", () => {
    const source = [
      "A photo caption.",
      "# Carbon Monoxide Poisoning Basics",
      "## What it is\n\nText.",
      "## Risk factors\n\nText.",
      "## Reducing risk\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: 題名の下でも、節の見出しどうしの混在は指摘する", () => {
    const source = ["# Carbon Monoxide Poisoning Basics", "## What it is\n\nText.", "## Risk factors\n\nText.", "## Reducing Household Risk\n\nText."].join(
      "\n\n",
    );
    assert.deepEqual(quotesFor(source), ["Reducing Household Risk"]);
  });

  it("valid: 深さ 1 が複数あれば、別の記事の題名かもしれないので、深さ 1 は指摘しない", () => {
    const source = [
      "# New Online at the Library",
      "## New legal gazettes\n\nText.",
      "# Harbour Town Photographs\n\nText.",
      "# Now online: two new grants\n\nText.",
      "## Silent film scores\n\nText.",
      "## New web archives\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: 深さ 1 が複数あっても、その下の節の見出しどうしの混在は指摘する", () => {
    const source = [
      "# New Online at the Library",
      "## New legal gazettes\n\nText.",
      "# Now online: two new grants\n\nText.",
      "## Silent film scores\n\nText.",
      "## New web archives\n\nText.",
      "## Fresh Harbour Photographs\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["Fresh Harbour Photographs"]);
  });

  it("invalid: 章としての深さ 1 も流儀の証拠に数え、少数派の節の見出しは指摘する", () => {
    const source = [
      "# Shared values\n\nText.",
      "# Team membership\n\nText.",
      "# Team groups\n\nText.",
      "## Planning Groups\n\nText.",
      "## Yearly Group Reports\n\nText.",
      "# Repository guidelines\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["Planning Groups", "Yearly Group Reports"]);
  });

  it("invalid: 最初の見出しが深さ 2 なら、それも節として比べる", () => {
    const source = ["## Carbon Monoxide Basics\n\nText.", "## What it is\n\nText.", "## Risk factors\n\nText.", "## Reducing risk\n\nText."].join("\n\n");
    assert.deepEqual(quotesFor(source), ["Carbon Monoxide Basics"]);
  });

  it("invalid: 節が同数に割れたら、題名と違うほうを指摘する", () => {
    const source = ["# Osaka sales trip", "## How the visits run\n\nText.", "## Expected Costs\n\nText."].join("\n\n");
    assert.deepEqual(quotesFor(source), ["Expected Costs"]);
    const titled = ["# Osaka Sales Trip", "## How the visits run\n\nText.", "## Expected Costs\n\nText."].join("\n\n");
    assert.deepEqual(quotesFor(titled), ["How the visits run"]);
  });

  it("valid: 少数派が上限より多ければ、流儀が 2 つあると見て指摘しない", () => {
    const sections = ["Why It Broke", "What We Changed", "Next Steps", "how the visits run", "Expected costs", "Common questions", "Getting started"];
    const source = ["# Osaka sales trip", ...sections.map((heading) => `## ${heading}\n\nText.`)].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("valid: 節が同数に割れて題名が無い・判定できないなら、少数派は無い", () => {
    assert.deepEqual(quotesFor(["## How the visits run\n\nText.", "## Expected Costs\n\nText."].join("\n\n")), []);
    assert.deepEqual(quotesFor(["# Osaka", "## How the visits run\n\nText.", "## Expected Costs\n\nText."].join("\n\n")), []);
  });
});

describe("isTitleCase と略語", () => {
  it("大文字だけの語（略語）は Title Case の証拠にしない。ほかに 1 語しか無ければ判定できない", () => {
    assert.equal(isTitleCase("Proposed FCPs"), undefined);
    assert.equal(isTitleCase("Opening a PR"), undefined);
    assert.equal(isTitleCase("Active FCPs"), undefined);
  });

  it("略語を除いた語で判定する", () => {
    assert.equal(isTitleCase("RFCs waiting to be merged"), false);
    assert.equal(isTitleCase("Nominated RFCs, PRs and issues NOT discussed this meeting"), false);
    assert.equal(isTitleCase("Using the API client"), false);
    assert.equal(isTitleCase("Using the API Client"), true);
    assert.equal(isTitleCase("Basic Mechanics"), true);
  });
});

describe("isTitleCase と見出しの最初の語", () => {
  it("最初の語はどちらの流儀でも大文字なので数えない。名前や略語を除いて残る後ろの 1 語で判定する", () => {
    const names = new Set(["Incident", "Review"]);
    assert.equal(isTitleCase("Incident Review Completion", names), true);
    assert.equal(isTitleCase("Incident Review completion", names), false);
    assert.equal(isTitleCase("API Reference"), true);
    assert.equal(isTitleCase("API reference"), false);
    assert.equal(isTitleCase("The Plan"), true);
    assert.equal(isTitleCase("Incident Review", names), undefined);
  });

  it("小文字で始まる最初の語（コードや名前）は数え、それを含めて 2 語ないと判定しない", () => {
    assert.equal(isTitleCase("impl DispatchFromDyn for Cell and UnsafeCell"), false);
    assert.equal(isTitleCase("iOS"), undefined);
  });
});

describe("title-case-consistency と文の途中の名前を含む見出し", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: 名前の後ろの語が大文字なら Title Case に数え、流儀が半々なら少数派は無い（an incident review handbook page）", () => {
    const source = [
      "## Roles\n\nThe Review Lead opens every Incident Review.",
      "## Incident Review Completion\n\nText.",
      "## Customer Engagement\n\nText.",
      "## Unowned Services\n\nText.",
      "## Guidance for conducting a review\n\nText.",
      "## Match actions to the root cause\n\nText.",
      "## The criteria that trigger a review\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });
});

describe("isTitleCase と語の中のアポストロフィ", () => {
  it("字に挟まれた ’ と ʼ は ' と同じく語の中の字。’s は小文字の語にならない（Fed’s）", () => {
    assert.equal(isTitleCase("Monetary Policy and the Fed’s Framework Review"), true);
    assert.equal(isTitleCase("Monetary Policy and the Fedʼs Framework Review"), true);
    assert.equal(isTitleCase("Monetary Policy and the Fed's Framework Review"), true);
    assert.equal(isTitleCase("The Board’s Review"), true);
  });

  it("’ のあとの小文字の語は、語の中の字でなくても小文字として数える", () => {
    assert.equal(isTitleCase("The Fed’s framework review"), false);
    assert.equal(isTitleCase("What the ‘Board’ reviews"), false);
    assert.equal(isTitleCase("Policy Under ‘Review’ now"), false);
  });

  it("閉じる引用符の ’ は語の中の字にしない", () => {
    assert.equal(isTitleCase("The ‘Board’ Reviews Policy"), true);
  });
});

describe("title-case-consistency と語の中のアポストロフィ", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: ’s を含む Title Case の題名と Title Case の節（Fed speech）", () => {
    const source = [
      "## Speech",
      "### Monetary Policy and the Fed’s Framework Review",
      "#### Current Economic Conditions and Near-Term Outlook\n\nText.",
      "#### Evolution of Monetary Policy Framework\n\nText.",
      "#### Elements of the Revised Consensus Statement\n\nText.",
      "#### Conclusion\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: ’s を含む sentence case の見出しは、Title Case の中で指摘する", () => {
    const source = [
      "## Current Economic Conditions\n\nText.",
      "## Evolution of the Framework\n\nText.",
      "## Elements of the Statement\n\nText.",
      "## The Board’s next review\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["The Board’s next review"]);
  });
});

describe("title-case-consistency と略語", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: 略語しか大文字の語が無い見出しは、sentence case の中で指摘しない（rust-lang minutes, 18F code review）", () => {
    const source = [
      "# T-lang meeting agenda",
      "## Meeting roles\n\nText.",
      "## Scheduled meetings\n\nText.",
      "## Proposed FCPs\n\nText.",
      "## Active FCPs\n\nText.",
      "## Action item review\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
    const review = ["## Why reviews?\n\nText.", "## For code submitters\n\nText.", "## Who merges\n\nText.", "## Opening a PR\n\nText."].join("\n\n");
    assert.deepEqual(quotesFor(review), []);
  });

  it("invalid: 略語のほかにも大文字の語があれば Title Case（18F one-on-ones）", () => {
    const source = [
      "## Basic Mechanics\n\nText.",
      "## Taking notes\n\nText.",
      "## Alternate strategies\n\nText.",
      "## What to cover during the future part\n\nText.",
      "## Using the API Client\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["Basic Mechanics", "Using the API Client"]);
  });
});

describe("minorityCase", () => {
  it("少ないほうの流儀。題名の流儀は関係しない", () => {
    assert.equal(minorityCase({ titleCase: 1, sentenceCase: 3 }, undefined), true);
    assert.equal(minorityCase({ titleCase: 1, sentenceCase: 3 }, true), true);
    assert.equal(minorityCase({ titleCase: 5, sentenceCase: 2 }, false), false);
  });

  it("片方しか無ければ少数派は無い", () => {
    assert.equal(minorityCase({ titleCase: 0, sentenceCase: 4 }, true), undefined);
    assert.equal(minorityCase({ titleCase: 4, sentenceCase: 0 }, false), undefined);
    assert.equal(minorityCase({ titleCase: 0, sentenceCase: 0 }, true), undefined);
  });

  it("同数なら題名と違う流儀が少数派。題名が無ければ決めない", () => {
    assert.equal(minorityCase({ titleCase: 2, sentenceCase: 2 }, true), false);
    assert.equal(minorityCase({ titleCase: 2, sentenceCase: 2 }, false), true);
    assert.equal(minorityCase({ titleCase: 1, sentenceCase: 1 }, undefined), undefined);
  });
});

describe("isTitleCase と vs・v.・via", () => {
  it("Title Case でも小文字のまま書く語（Chicago・APA・AP・MLA のどれでも小文字）は、大文字化の判定から外す", () => {
    assert.equal(isTitleCase("Development Environment vs MulmoChat"), true);
    assert.equal(isTitleCase("Method A vs. Method B"), true);
    assert.equal(isTitleCase("Storm Surge v. Storm Tide"), true);
    assert.equal(isTitleCase("Configuring Each Service via Config"), true);
  });

  it("大文字で書いた Vs・Via も Title Case の語", () => {
    assert.equal(isTitleCase("Storm Surge Vs. Storm Tide"), true);
    assert.equal(isTitleCase("Switch Via Environment Variable"), true);
  });

  it("ほかの語が小文字なら sentence case のまま", () => {
    assert.equal(isTitleCase("Switch via environment variable"), false);
    assert.equal(isTitleCase("Storm surge vs storm tide"), false);
    assert.equal(isTitleCase("Storm surge v. storm tide"), false);
  });
});

describe("isTitleCase と短い接続詞 if・nor", () => {
  it("AP・APA の Title Case が小文字で書く if・nor は、どちらの流儀の証拠にもしない", () => {
    assert.equal(isTitleCase("What To Do if You Suspect a Phishing Attack"), true);
    assert.equal(isTitleCase("What To Do If You Suspect a Phishing Attack"), true);
    assert.equal(isTitleCase("Neither Here nor There"), true);
  });

  it("ほかの語が小文字なら sentence case のまま", () => {
    assert.equal(isTitleCase("What to do if you suspect a phishing attack"), false);
    assert.equal(isTitleCase("What to do If you suspect a phishing attack"), false);
  });
});

describe("title-case-consistency と短い接続詞 if", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: if だけを小文字にした Title Case の見出しは、Title Case の文書の中で指摘しない", () => {
    const source = [
      "## How To Recognize Scams\n\nText.",
      "## How To Protect Yourself\n\nText.",
      "## What To Do if You Suspect a Scam\n\nText.",
      "## How To Report Scams\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: sentence case の文書の中の Title Case の見出しは、if があっても指摘する", () => {
    const source = [
      "## How to recognize scams\n\nText.",
      "## How to protect yourself\n\nText.",
      "## What To Do if You Suspect a Scam\n\nText.",
      "## How to report scams\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["What To Do if You Suspect a Scam"]);
  });
});

describe("title-case-consistency と vs", () => {
  before(async () => {
    await en.prepare?.({ pos: true });
  });

  it("valid: vs を挟んだ Title Case の見出しは、Title Case の文書の中で指摘しない（MulmoChat の記事）", () => {
    const source = [
      "## Plugin Structure\n\nText.",
      "## Sample Plugin Code\n\nText.",
      "## Development Environment vs MulmoChat\n\nText.",
      "## Publishing the Package\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: sentence case の文書の中の、vs を挟んだ Title Case の見出しは指摘する", () => {
    const source = [
      "## Plugin structure\n\nText.",
      "## Sample plugin code\n\nText.",
      "## Development Environment vs MulmoChat\n\nText.",
      "## Publishing the package\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["Development Environment vs MulmoChat"]);
  });
});

describe("isTitleCase と番号の札・曜日と月の名", () => {
  it("頭の番号の札（Section 3. / Day 1: / Part II:）は語に数えない", () => {
    assert.equal(isTitleCase("Section 1. Purpose"), undefined);
    assert.equal(isTitleCase("Section 3. Keeping records"), false);
    assert.equal(isTitleCase("Part II: Retention Periods"), true);
    assert.equal(isTitleCase("Day 1: Arrival"), undefined);
  });

  it("頭の字やローマ数字の札（b. / iv) / (c)）は語に数えない", () => {
    assert.equal(isTitleCase("b. Feasibility Feedback—Idle Capacity"), true);
    assert.equal(isTitleCase("b. Feasibility feedback"), false);
    assert.equal(isTitleCase("iv) Cost Considerations"), true);
    assert.equal(isTitleCase("(c) Entity Overview"), true);
    assert.equal(isTitleCase("A Guide to Billing"), true);
    assert.equal(isTitleCase("e.g. a short guide"), false);
  });

  it("小文字の札の見出しは、Title Case の節のなかで少数派に数えない", () => {
    const source = ["## a. Entity Overview\n\nText.", "## b. Feasibility Feedback—Idle Capacity\n\nText.", "## c. Cost Drivers\n\nText."].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("番号の後ろに区切りの無い名前（Windows 11 Setup）は札ではない", () => {
    assert.equal(isTitleCase("Windows 11 Setup"), true);
    assert.equal(isTitleCase("Windows 11 setup"), false);
    assert.equal(isTitleCase("Budget 2026: cuts"), false);
  });

  it("札の後ろの括弧に入れた題（Section 1 (Labels)）も、札は語に数えない", () => {
    assert.equal(isTitleCase("Section 1 (Labels)"), undefined);
    assert.equal(isTitleCase("Section 2 (Clearing out)"), false);
    assert.equal(isTitleCase("Section 2 (Clearing Out)"), true);
    const source = ["# Kitchen rules", "## Section 1 (Labels)\n\nText.", "## Section 2 (Clearing out)\n\nText.", "## Section 4 (Dishes)\n\nText."].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: May は月の名でもふつうの語でもあるので、証拠から外さない", () => {
    const source = ["## Release Notes\n\nText.", "## Deployment Guide\n\nText.", "## Support Contacts\n\nText.", "## May updates\n\nText."].join("\n\n");
    assert.deepEqual(quotesFor(source), ["May updates"]);
  });

  it("曜日・月の名は、渡されればどちらの流儀の証拠にもしない", () => {
    const fixed = new Set(["Saturday", "November"]);
    assert.equal(isTitleCase("Saturday 21 November 2026", fixed), undefined);
    assert.equal(isTitleCase("Saturday 21 November 2026"), true);
    assert.equal(isTitleCase("Plans for November", fixed), undefined);
    assert.equal(isTitleCase("Our Plans for November", fixed), true);
  });
});

describe("title-case-consistency と番号の札・曜日と月の名", () => {
  it("valid: 一語の題の Section 見出しは Title Case と数えない", () => {
    const source = [
      "# Records Management Regulation",
      "## Section 1. Purpose\n\nText.",
      "## Section 2. Definitions\n\nText.",
      "## Section 3. Keeping records\n\nText.",
      "## Section 4. Retention periods\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("valid: 日付の見出しは、曜日と月の名だけでは Title Case と数えない", () => {
    const source = ["# Staff Outing Schedule", "## Day 1: Saturday 21 November 2026\n\nText.", "## Accommodation\n\nText.", "## Cost per person\n\nText."].join(
      "\n\n",
    );
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: 札を外しても流儀が違う見出しは指摘する", () => {
    const source = ["## Section 1. Keeping records\n\nText.", "## Section 2. Retention periods\n\nText.", "## Section 3. Destruction Of Records\n\nText."].join(
      "\n\n",
    );
    assert.deepEqual(quotesFor(source), ["Section 3. Destruction Of Records"]);
  });
});

describe("isTitleCase と型式の名前・/ で並べた名前", () => {
  it("番号が続く大文字の語（Glider 200）は型式の名前で、どちらの流儀の証拠にもしない", () => {
    assert.equal(isTitleCase("ACME Glider 200"), undefined);
    assert.equal(isTitleCase("Fitting the Glider 200 Seats"), true);
    assert.equal(isTitleCase("Fitting the Glider 200 seats"), false);
  });

  it("4 桁の年が続く語（Timeline 1901-1950）は型式の名前と限らないので、証拠に残す", () => {
    assert.equal(isTitleCase("Storm Timeline 1901-1950"), true);
    assert.equal(isTitleCase("Storm timeline 1901-1950"), false);
  });

  it("番号が続く小文字の語（version 2）は sentence case の証拠のまま", () => {
    assert.equal(isTitleCase("Upgrade to version 2"), false);
  });

  it("空白を挟んだ / の後ろの名前は、見出しの頭と同じく最初の語を数えない", () => {
    assert.equal(isTitleCase("ACME Glider 200 / Seabird"), undefined);
    assert.equal(isTitleCase("Ferries / Boats"), undefined);
    assert.equal(isTitleCase("Login / Sign Up"), true);
    assert.equal(isTitleCase("Rolling stock / fleet"), false);
  });
});

describe("title-case-consistency と型式の名前", () => {
  it("valid: 名前だけの型式の見出し（略語・型式・番号・別名）は、sentence case の文書の中で指摘しない", () => {
    const source = [
      "# Coast line guide",
      "## Getting there\n\nText.",
      "## By coach\n\nText.",
      "## Rolling stock\n\nText.",
      "### ACME Glider 200 / Seabird\n\nText.",
      "### Older carriages\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: 型式の見出しがあっても、Title Case の見出しは指摘する", () => {
    const source = [
      "# Coast line guide",
      "## Getting there\n\nText.",
      "## By coach\n\nText.",
      "## Rolling stock\n\nText.",
      "### ACME Glider 200 / Seabird\n\nText.",
      "## Fares and Passes\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["Fares and Passes"]);
  });
});

describe("namesWrittenMidSentence", () => {
  it("文の途中で大文字の語を、所有格の形と一緒に返す", () => {
    const names = namesWrittenMidSentence(["The service announced that Flood Inundation Mapping is available, said NOAA Administrator Jacobs."]);
    ["Flood", "Inundation", "Mapping", "NOAA", "NOAA's", "Administrator", "Jacobs"].forEach((name) => assert.ok(names.has(name), name));
  });

  it("文の頭の語は名前と数えない", () => {
    assert.deepEqual([...namesWrittenMidSentence(["Maps help forecasters."])], []);
  });

  it("所有格は外して数え、曲がったアポストロフィも同じ", () => {
    const names = namesWrittenMidSentence(["Today NOAA’s service expanded."]);
    assert.ok(names.has("NOAA"));
    assert.ok(names.has("NOAA's"));
  });

  it("番号が続く語（Example 4）は札で、名前と数えない", () => {
    assert.deepEqual([...namesWrittenMidSentence(["We follow a running example, called Example 4."])], []);
  });

  it("引用符の中の題は名前と数えない", () => {
    assert.deepEqual([...namesWrittenMidSentence(['The source is "Food Ingredients and Food Culture" from the county.'])], []);
    assert.deepEqual([...namesWrittenMidSentence(["The source is “Food Ingredients and Food Culture” from the county."])], []);
  });

  it("小文字だけの文や空の入力では何も返さない", () => {
    assert.deepEqual([...namesWrittenMidSentence(["it is all lowercase here."])], []);
    assert.deepEqual([...namesWrittenMidSentence([])], []);
    assert.deepEqual([...namesWrittenMidSentence([""])], []);
  });
});

describe("title-case-consistency と本文が名前として書く語", () => {
  // noaa-press-flood-mapping の形。About のほかは、本文が文の途中で大文字で書く名前。
  it("valid: 見出しの大文字が本文でも大文字の名前から来るなら、Title Case と数えない", () => {
    const source = [
      "# Flood maps now cover the country",
      "## Experimental maps provide guidance for the public\n\nThe service announced today that Flood Inundation Mapping is available, said NOAA staff.",
      "## Making a difference from day one\n\nText.",
      "## About NOAA’s Flood Inundation Mapping\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), []);
  });

  it("invalid: 本文が小文字で書く語の見出しは、これまでどおり Title Case と数える", () => {
    const source = [
      "# Flood maps now cover the country",
      "## Experimental maps provide guidance for the public\n\nThe service shows flood inundation for the public.",
      "## Making a difference from day one\n\nText.",
      "## About Flood Inundation Maps\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["About Flood Inundation Maps"]);
  });

  it("invalid: 本文が番号の札（Example 4）で大文字にする語は、名前と数えない", () => {
    const source = [
      "## Lifetime inference constraints\n\nWe explain the design with a running example, called Example 4.",
      "## Solving constraints\n\nText.",
      "## Running Example\n\nText.",
    ].join("\n\n");
    assert.deepEqual(quotesFor(source), ["Running Example"]);
  });
});

describe("withoutLeadingLabel over generated headings", () => {
  const LEADS = ["", " ", "\t", "x"];
  const WORDS = ["Section", "Rule", "Day", "A", "ab", "SECTION", "Été"];
  const GAPS = [" ", "  ", "", "\t"];
  const NUMBERS = ["1", "12", "123", "1234", "1.2", "1.2.3", "1.", ".2", "IV", "XLC", "iv", ""];
  const ENDS = [".", ":", ")", "-", "–", "—", " ", "(", " (", ". ", ": ", " - ", "x", ""];
  const TITLES = ["", "Labels", "(Labels)", "Clearing out", " Setup", "2 (Dishes)"];
  const SEED = 7;
  const COUNT = 20000;
  const MULTIPLIER = 48271;
  const MODULUS = 2147483647;

  it(`removes only a prefix, ends it at a mark or before a bracket, and keeps the title (seed ${String(SEED)})`, () => {
    let seed = SEED;
    const pick = (list: readonly string[]): string => {
      seed = (seed * MULTIPLIER) % MODULUS;
      return list[seed % list.length] ?? "";
    };
    const LABEL = /^\s*\p{Lu}\p{Ll}+\s+\S+?(?:\s*[.:)\-\u2013\u2014]\s+|\s+)$/u;
    Array.from({ length: COUNT }, () => [pick(LEADS), pick(WORDS), pick(GAPS), pick(NUMBERS), pick(ENDS), pick(TITLES)].join("")).forEach((heading) => {
      const rest = withoutLeadingLabel(heading);
      assert.ok(heading.endsWith(rest), heading);
      const removed = heading.slice(0, heading.length - rest.length);
      if (removed !== "") assert.match(removed, LABEL, heading);
      if (removed !== "" && !/[.:)\-\u2013\u2014]\s+$/u.test(removed)) assert.ok(rest.startsWith("("), heading);
    });
  });
});
