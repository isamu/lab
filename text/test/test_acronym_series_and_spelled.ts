import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { numberedSeries } from "../packages/chaff/src/detectors/acronym-series.ts";
import { spelledInSentence } from "../packages/chaff/src/detectors/acronym-gloss.ts";
import { referenceEntrySpans } from "../packages/chaff/src/detectors/reference-entry.ts";

// undefined-acronym and capitals the reader does not need spelled out: a series cited by several numbers, a name written out
// earlier in the same sentence, an entry of a bracket-keyed reference list, a judge's surname after his title, a
// trademark, a citation of a code. An organisation's name stays reported: a team lists it under names. The excerpts are from US federal documents (public domain:
// Federal Reserve notes, an RFC's reference list, a FEMA citation, a Supreme Court opinion) or self-written.

const doc = (...body: string[]): string => ["# Notes", "", ...body, "", "The SRE joins the call."].join("\n");

describe("numberedSeries", () => {
  it("valid: capitals before two different numbers", () => {
    assert.deepEqual([...numberedSeries("This document is subject to BCP 78. The key words are in BCP 14.")], ["BCP"]);
    assert.deepEqual([...numberedSeries("Puerto Rico Hurricane Maria (DR 4339) and U.S. Virgin Islands Hurricane Maria (DR 4340)")], ["DR"]);
    assert.deepEqual([...numberedSeries("It obsoletes RFC 5785 and updates RFC 7230.")], ["RFC"]);
  });

  it("invalid: one number, the same number twice, years, decimals, ranges and longer identifiers", () => {
    assert.deepEqual([...numberedSeries("Generic Syntax, STD 66, January 2005.")], []);
    assert.deepEqual([...numberedSeries("See BCP 78. Again, BCP 78.")], []);
    assert.deepEqual([...numberedSeries("SKO 2024 and SKO 2025 were in Austin.")], []);
    assert.deepEqual([...numberedSeries("PM 2.5 and PM 10.5 levels")], []);
    assert.deepEqual([...numberedSeries("the SLO 100-200 band and the SLO 300-400 band")], []);
    assert.deepEqual([...numberedSeries("the ABC 12x and ABC 13x parts")], []);
  });

  it("abnormal input: empty text, lone capitals", () => {
    assert.deepEqual([...numberedSeries("")], []);
    assert.deepEqual([...numberedSeries("RFC BCP STD")], []);
  });
});

describe("spelledInSentence", () => {
  it("valid: the name earlier in the sentence than the acronym's first use", () => {
    const sba = "7. U.S. Small Business Administration, Office of Advocacy, 2025 Small Business Profile: Rural Areas (Washington: SBA, August).";
    assert.deepEqual([...spelledInSentence([sba])], ["SBA"]);
    const nigc = "In re Colo. River Indian Tribes, NOV/CFA 01-01, 5-6 (Nat'l Indian Gaming Comm'n May 30, 2002) (NIGC Final Order).";
    assert.deepEqual([...spelledInSentence([nigc])], ["NIGC"]);
    const jchs = "See Joint Center for Housing Studies of Harvard University (2026), America's Rental Housing 2026 (Cambridge, Mass.: JCHS).";
    assert.deepEqual([...spelledInSentence([jchs])], ["JCHS"]);
  });

  it("valid: a name closed by a common noun in lower case, and a passage of several sentences", () => {
    assert.deepEqual([...spelledInSentence(["Someone used your stolen Social Security number. A return was filed using your SSN."])], ["SSN"]);
    assert.deepEqual([...spelledInSentence(["Apply for an Employer Identification number before you hire, and keep the EIN."])], ["EIN"]);
  });

  it("invalid: a closing noun that gives another letter, or a name of one word before it", () => {
    assert.deepEqual([...spelledInSentence(["Your Social Security card is safe. Keep your SSN private."])], []);
    assert.deepEqual([...spelledInSentence(["The Security number is printed. Keep your SSN private."])], []);
    assert.deepEqual([...spelledInSentence(["Keep your SSN private. Someone used your Social Security number."])], []);
  });

  it("invalid: the name after the first use, in another passage, with other words between, or not word for word", () => {
    const after = ["Use the OIT signature logo.", "Enter Office of Information and Technology for the OIT logo."];
    assert.deepEqual([...spelledInSentence(after)], []);
    assert.deepEqual([...spelledInSentence(["The National Park Service runs it.", "Ask the NPS desk."])], []);
    assert.deepEqual([...spelledInSentence(["Our Customer Relations team uses the CRM daily."])], []);
    assert.deepEqual([...spelledInSentence(["Small business, Administration and the SBA."])], []);
    assert.deepEqual([...spelledInSentence(["The SBA is the Small Business Administration."])], []);
    // A bracket right after the name is the bracketed expansion, which the expansion reader decides.
    assert.deepEqual([...spelledInSentence(["The Department of Health and Human Services (HHS and the Department) met."])], []);
    assert.deepEqual([...spelledInSentence(["The Advanced Research Projects Agency for Health (ARPA-H program) funds it."])], []);
  });

  it("valid: two letters a name joins across a small word", () => {
    assert.deepEqual([...spelledInSentence(["Do not write Member of the Senedd (Wales), just MS."])], ["MS"]);
    assert.deepEqual([...spelledInSentence(["The Bank of Lisbon publishes it, and the BL desk answers."])], ["BL"]);
    assert.deepEqual([...spelledInSentence(["Ask the Office for Grants; the OG list is short."])], ["OG"]);
  });

  it("invalid: two letters joined after the first use, by a word that is not small, or by a small word that ends the name", () => {
    assert.deepEqual([...spelledInSentence(["Write MS, not Member of the Senedd."])], []);
    assert.deepEqual([...spelledInSentence(["Member with Senedd and the MS rule."])], []);
    assert.deepEqual([...spelledInSentence(["Ask the Member of, Senedd and the MS rule."])], []);
    assert.deepEqual([...spelledInSentence(["The Member of the panel and the MP vote."])], []);
    // The head of a longer name: Bureau of Lisbon Enterprise Board is not BL.
    assert.deepEqual([...spelledInSentence(["The Bureau of Lisbon Enterprise Board reviews it so that the BL acts as one."])], []);
    assert.deepEqual([...spelledInSentence(["The Bureau of Lisbon of Portugal reviews it so that the BL acts as one."])], []);
  });

  it("abnormal input: no sentences, empty sentences, two letters only", () => {
    assert.deepEqual([...spelledInSentence([])], []);
    assert.deepEqual([...spelledInSentence(["", " "])], []);
    assert.deepEqual([...spelledInSentence(["Data Protection by the DP team."])], []);
    assert.deepEqual([...spelledInSentence(["of the MS"])], []);
  });
});

describe("undefined-acronym and a name written out earlier in the paragraph", () => {
  it("en: a name of two letters joined by a small word explains the acronym after it", () => {
    assert.deepEqual(reportedAcronyms(en, doc("Do not use Member of the Senedd (Wales), just MS.")), ["SRE"]);
  });

  it("en: two capitalised words side by side do not", () => {
    assert.deepEqual(reportedAcronyms(en, doc("Data Protection is run by the DP team.")), ["DP", "SRE"]);
  });

  it("en: the name in the sentence before, in the same paragraph, explains the acronym", () => {
    const paragraph = "Identity theft occurs when someone uses your stolen Social Security number to file a return. A return was filed using your SSN.";
    assert.deepEqual(reportedAcronyms(en, doc(paragraph)), ["SRE"]);
  });

  it("en: the name in another paragraph does not", () => {
    assert.deepEqual(reportedAcronyms(en, doc("Someone used your stolen Social Security number.", "", "A return was filed using your SSN.")), ["SSN", "SRE"]);
  });

  it("en: a list item is a passage of its own", () => {
    assert.deepEqual(reportedAcronyms(en, doc("- Keep your Social Security number.", "- A return used your SSN.")), ["SSN", "SRE"]);
  });
});

describe("referenceEntrySpans", () => {
  const list = [
    "8.2.  Informative References",
    "",
    '   [FETCH]    WHATWG, "Fetch - Living Standard",',
    "              <https://fetch.spec.whatwg.org/>.",
    "",
    '   [RFC3986]  Berners-Lee, T., Fielding, R., and L. Masinter, "Uniform',
    '              Resource Identifier (URI): Generic Syntax", STD 66,',
    "              RFC 3986, DOI 10.17487/RFC3986, January 2005.",
    "",
    "   The IANA registry is updated.",
  ].join("\n");
  const covered = (word: string): boolean => referenceEntrySpans(list).some((span) => span.start <= list.indexOf(word) && list.indexOf(word) < span.end);

  it("valid: the label's line and the lines indented under it", () => {
    assert.equal(covered("WHATWG"), true);
    assert.equal(covered("STD 66"), true);
  });

  it("invalid: the prose after the list, a heading, a link definition, a label without a wide gap", () => {
    assert.equal(covered("IANA"), false);
    assert.equal(covered("Informative"), false);
    assert.deepEqual(referenceEntrySpans("[FETCH]: https://fetch.spec.whatwg.org/"), []);
    assert.deepEqual(referenceEntrySpans("[FETCH] WHATWG says so."), []);
  });

  it("valid: a label too long for its column, followed by one space or alone on its line", () => {
    const long = [
      '   [GUIDE.DISC] Example Institute, "The ACME Guide to',
      '              Disclosure", August 2017.',
      "",
      "   [STD.1234.2018]",
      '              ISO, "Security techniques", ISO/IEC 1234:2018.',
      "",
      "   The IANA registry is updated.",
    ].join("\n");
    const inEntry = (word: string): boolean => referenceEntrySpans(long).some((span) => span.start <= long.indexOf(word) && long.indexOf(word) < span.end);
    assert.equal(inEntry("ACME"), true);
    assert.equal(inEntry("Disclosure"), true);
    assert.equal(inEntry("IEC"), true);
    assert.equal(inEntry("IANA"), false);
  });

  it("invalid: prose opening a line with a bracketed citation, its next line no deeper", () => {
    const prose = ["   [JSON] and XML [XML] formats describe the", "   specifics of a problem.", "", "   [XSLT]", "   is cited here."].join("\n");
    assert.deepEqual(referenceEntrySpans(prose), []);
  });

  it("abnormal input: empty text, a label alone", () => {
    assert.deepEqual(referenceEntrySpans(""), []);
    assert.deepEqual(referenceEntrySpans("[FETCH]"), []);
    assert.deepEqual(referenceEntrySpans("[FETCH]\n"), []);
  });
});

describe("undefined-acronym: series, spelled names, reference entries, judges, companies, trademarks and code citations", () => {
  it("valid: a series cited by number, a name before the acronym, a reference entry", () => {
    assert.deepEqual(reportedAcronyms(en, doc("See FEMA's disaster declarations: Hurricane Maria (DR 4339) and Hurricane Irma (DR 4340).")), ["FEMA", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("1. U.S. Small Business Administration, 2025 Small Business Profile (Washington: SBA, August).")), ["SRE"]);
    const references = [
      "# Notes",
      "",
      "The SRE joins the call; see [FETCH].",
      "",
      '   [FETCH]    WHATWG, "Fetch - Living Standard",',
      "              STD 66, January 2005.",
    ];
    assert.deepEqual(reportedAcronyms(en, references.join("\n")), ["SRE"]);
    const longLabel = [
      "# Notes",
      "",
      "The SRE joins the call.",
      "",
      '   [GUIDE.DISC] Example Institute, "The ACME Guide to',
      '              Disclosure", August 2017.',
    ];
    assert.deepEqual(reportedAcronyms(en, longLabel.join("\n")), ["SRE"]);
  });

  it("invalid: a lone DR, a name in another paragraph, capitals in prose", () => {
    assert.deepEqual(reportedAcronyms(en, doc("The DR plan is tested yearly.")), ["DR", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("The Small Business Administration helps.", "", "Ask the SBA.")), ["SBA", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("WHATWG publishes the Fetch standard.")), ["WHATWG", "SRE"]);
  });

  it("valid: a judge's surname after his title, a trademark, a code cited by section", () => {
    const opinion = "Mr. Justice BULLER, in the case of the King v. Pasmore, agreed, and Lord KENYON says so, as did Lord HOLT.";
    assert.deepEqual(reportedAcronyms(en, doc(opinion)), ["SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("Use Adobe® Acrobat DC® to add structure.")), ["SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("See 44 USC. 3502 (20).")), ["SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("The President, by Executive Order No. 6199 (15 USCA § 709 note), and (15 USCA Appendix § 12), acted.")), [
      "SRE",
    ]);
    const governmentRights = "The Software is a commercial item according to FAR section 12.212 and DFARS 227.7202, and any other use is prohibited.";
    assert.deepEqual(reportedAcronyms(en, doc(governmentRights)), ["SRE"]);
  });

  it("invalid: the same capitals without the title or the mark", () => {
    assert.deepEqual(reportedAcronyms(en, doc("The HOLT team reviews it.")), ["HOLT", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("The GT team owns the rights.")), ["GT", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("Use DC power here.")), ["DC", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("The USCA team met.")), ["USCA", "SRE"]);
    assert.deepEqual(reportedAcronyms(en, doc("The FAR team met.")), ["FAR", "SRE"]);
  });

  it("invalid: an organisation's acronym inside its name stays reported: readers list such names under names in chaff.yaml", () => {
    assert.deepEqual(reportedAcronyms(en, doc("FormGen Inc. and GT Interactive Software Corp. own the rights.")), ["GT", "SRE"]);
    assert.deepEqual(reportedAcronyms(ja, "# 連絡\n\nサイエンスアゴラ2025運営事務局（TSP太陽（株）内）。SREが対応する。\n"), ["TSP", "SRE"]);
  });
});
