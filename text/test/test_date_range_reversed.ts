import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";
import { rangeFrameOf, withoutTrailingWeekday } from "../packages/chaff/src/structure/date-range.ts";
import { afterSpanLabel } from "../packages/chaff/src/structure/span-label.ts";
import { occurrences, type StartEndWord } from "../packages/chaff/src/structure/start-end-range.ts";
import { reversedReading, YEAR_END_CROSSING_DAYS } from "../packages/chaff/src/structure/range-years.ts";

// 期間の終わりが始まりより前（date-range-reversed）。「4月1日〜3月31日」のように、範囲の記号でつないだ二つの日付を比べる。

const RULE = "date-range-reversed";

const found = (source: string, adapter: LanguageAdapter = en): string[] =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), { [RULE]: "normal" }, false, "business/report")
    .findings.filter((finding) => finding.rule === RULE)
    .map((finding) => `${String(finding.values["start"])}>${String(finding.values["end"])}`);

/** The period as the finding shows it. */
const periods = (source: string, adapter: LanguageAdapter): string[] =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), { [RULE]: "normal" }, false, "business/report")
    .findings.filter((finding) => finding.rule === RULE)
    .map((finding) => String(finding.values["period"]));

const doc = (...lines: string[]): string => ["# Plan", "", ...lines, ""].join("\n");

describe("date-range-reversed", () => {
  it("a Japanese period joined by 〜 that ends before it starts, with weekdays in brackets", () => {
    assert.deepEqual(found(doc("期間は2026年4月1日（水）〜2026年3月31日（火）です。"), ja), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(found(doc("期間は2026年4月1日（水）〜2027年3月31日（水）です。"), ja), []);
  });

  it("から … まで is a period; から alone is not (it may be a change of date)", () => {
    assert.deepEqual(found(doc("2026年4月1日から2026年3月1日まで受け付けます。"), ja), ["2026-04-01>2026-03-01"]);
    assert.deepEqual(found(doc("会議を2026年4月10日から2026年4月3日に変更します。"), ja), []);
  });

  it("a period of one day is not reversed", () => {
    assert.deepEqual(found(doc("休館日：2026年4月1日〜2026年4月1日"), ja), []);
  });

  it("a period wrapped onto the next line is still a period", () => {
    assert.deepEqual(found(doc("期間は2026年4月1日〜", "2026年3月31日です。"), ja), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(periods(doc("期間は2026年4月1日〜", "2026年3月31日です。"), ja), ["2026年4月1日〜 2026年3月31日"]);
  });

  it("a line that ends with a range mark and a next line with words before the date is not a period", () => {
    assert.deepEqual(found(doc("開始は2026年4月1日〜", "受付の締切は2026年3月31日です。"), ja), []);
  });

  it("a list of dates, newest first, is not a period: the dash is the list's mark", () => {
    assert.deepEqual(found(doc("- 2026年3月24日", "- 2025年6月5日"), ja), []);
    assert.deepEqual(found(doc("- 24 March 2026", "- 5 June 2025")), []);
  });

  it("months are compared as months", () => {
    assert.deepEqual(found(doc("- 対象：2026年4月〜2025年3月"), ja), ["2026-04>2025-03"]);
  });

  it("a period written without a year may cross into the next year, so it is not judged", () => {
    assert.deepEqual(found(doc("休業：12月28日〜1月4日"), ja), []);
    assert.deepEqual(found(doc("休業：2026年12月28日〜1月4日"), ja), []);
  });

  it("a year written on one end carries to the other: start forward in Japanese, end back in English", () => {
    assert.deepEqual(found(doc("期間：2026年7月9日（木）〜7月8日（水）（1泊2日）"), ja), ["2026-07-09>2026-07-08"]);
    assert.deepEqual(found(doc("期間：2026年7月9日〜7月8日"), ja), ["2026-07-09>2026-07-08"]);
    assert.deepEqual(found(doc("期間：2026年7月9日（木）〜7月10日（金）"), ja), []);
    assert.deepEqual(found(doc("Dates: Thursday, July 9 – Wednesday, July 8, 2026 (one night)")), ["2026-07-09>2026-07-08"]);
    assert.deepEqual(found(doc("Dates: Thursday, July 9 – Friday, July 10, 2026 (one night)")), []);
  });

  it("a period that crosses the year end is written with one year and stays silent", () => {
    assert.deepEqual(found(doc("冬期講習：2026年12月28日（月）〜1月4日（月）"), ja), []);
    assert.deepEqual(found(doc("冬期講習：2026年12月28日〜1月4日"), ja), []);
    assert.deepEqual(found(doc("Winter course: Monday, December 28 – Monday, January 4, 2027")), []);
    assert.deepEqual(found(doc("Winter course: December 28 – January 4, 2027")), []);
  });

  it("weekdays decide the year: the same year's weekday reports even a short span, the next year's keeps a long one silent", () => {
    // 2026-12-28 は月曜、2027-01-04 も月曜、2026-01-04 は日曜。
    assert.deepEqual(found(doc("講習：2026年12月28日（月）〜1月4日（日）"), ja), ["2026-12-28>2026-01-04"]);
    // 2026-03-01 は日曜、2027-03-01 は月曜。またぐ読み方は300日を超えるが、曜日がそれを選ぶ。
    assert.deepEqual(found(doc("期間：2026年3月2日（月）〜3月1日（月）"), ja), []);
    assert.deepEqual(found(doc("期間：2026年3月2日（月）〜3月1日（日）"), ja), ["2026-03-02>2026-03-01"]);
    // 2027-12-28 は火曜、2026-12-28 は月曜。
    assert.deepEqual(found(doc("Course: Tuesday, December 28 – Monday, January 4, 2027")), ["2027-12-28>2027-01-04"]);
    assert.deepEqual(found(doc("Course: Monday, December 28 – Monday, January 4, 2027")), []);
  });

  it("an English period with a dash or through", () => {
    assert.deepEqual(found(doc("The trip runs March 5, 2026 – March 3, 2026.")), ["2026-03-05>2026-03-03"]);
    assert.deepEqual(found(doc("Open 5 April 2026 through 2 April 2026.")), ["2026-04-05>2026-04-02"]);
    assert.deepEqual(found(doc("Open 2 April 2026 through 5 April 2026.")), []);
  });

  it("a period quoted alone is an example of the mistake, not a period of the document (#621)", () => {
    assert.deepEqual(found(doc('| A period that runs backwards | "October 26, 2026 – October 19, 2026" |')), []);
    assert.deepEqual(found(doc("「2026年4月1日〜2026年3月31日」のような逆の期間"), ja), []);
    assert.deepEqual(found(doc('"The trip runs March 5, 2026 – March 3, 2026," she wrote.')), ["2026-03-05>2026-03-03"]);
  });

  it("to may move a date rather than span a period, so it is not a range", () => {
    assert.deepEqual(found(doc("The review moved from March 10, 2026 to March 3, 2026.")), []);
    assert.deepEqual(found(doc("The deadline was brought forward from 30 June 2026 to 15 June 2026.")), []);
    assert.deepEqual(found(doc("We rescheduled the audit from 10 March 2026 to 3 March 2026.")), []);
    assert.deepEqual(found(doc("The meeting from March 10, 2026 to March 3, 2026 was postponed.")), []);
    assert.deepEqual(found(doc("The review was rescheduled", "from March 10, 2026 to March 3, 2026.")), []);
    assert.deepEqual(found(doc("The launch was moved in Jan. from March 10, 2026 to March 3, 2026.")), []);
  });

  it("from … to and from … up to are a period, day first or month first", () => {
    assert.deepEqual(found(doc("The agreement runs from 1 November 2026 to 31 October 2026.")), ["2026-11-01>2026-10-31"]);
    assert.deepEqual(found(doc("It runs from November 1, 2026 to October 31, 2026.")), ["2026-11-01>2026-10-31"]);
    assert.deepEqual(found(doc("The promotion runs from 1 November 2026 up to 31 October 2026.")), ["2026-11-01>2026-10-31"]);
    assert.deepEqual(found(doc("The agreement runs from 1 November 2026 to 31 October 2027.")), []);
  });

  it("a weekday written before either date does not break the period", () => {
    assert.deepEqual(found(doc("It is effective from Wednesday, April 1, 2026 to Tuesday, March 31, 2026.")), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(found(doc("It runs Wednesday, April 1, 2026 through Tuesday, March 31, 2026.")), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(found(doc("It is effective from Wed, April 1, 2026 to Tue, March 31, 2026.")), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(found(doc("It is effective from Wednesday, April 1, 2026 to Wednesday, March 31, 2027.")), []);
    assert.deepEqual(found(doc("It moved from Wednesday, April 1, 2026 to a later day, March 31, 2026.")), []);
  });

  it("the frame needs its lead right before the first date, as a whole word, in the same sentence", () => {
    assert.deepEqual(found(doc("Apart from 1 November 2026 to 31 October 2026 nothing changes.")), ["2026-11-01>2026-10-31"]);
    assert.deepEqual(found(doc("Signed 1 November 2026 to 31 October 2026.")), []);
    assert.deepEqual(found(doc("We flew from Tokyo on 1 November 2026 to 31 October 2026.")), []);
    assert.deepEqual(found(doc("Therefrom 1 November 2026 to 31 October 2026.")), []);
    assert.deepEqual(found(doc("It moved. From 1 November 2026 to 31 October 2026 the office is open.")), ["2026-11-01>2026-10-31"]);
    assert.deepEqual(found(doc("It was removed from 1 November 2026 to 31 October 2026.")), ["2026-11-01>2026-10-31"]);
  });

  it("a lead with another joint is not a frame, and between … and names two dates to choose from", () => {
    assert.deepEqual(found(doc("Sent from 1 November 2026 and 31 October 2026.")), []);
    assert.deepEqual(found(doc("Choose between 1 May 2026 and 30 April 2026 for the workshop.")), []);
  });

  it("a change word in another sentence or paragraph does not stop the period", () => {
    assert.deepEqual(found(doc("The office moved. It is open from 1 November 2026 to 31 October 2026.")), ["2026-11-01>2026-10-31"]);
    assert.deepEqual(found(doc("It runs from 1 November 2026 to 31 October 2026. The date was then changed.")), ["2026-11-01>2026-10-31"]);
    assert.deepEqual(found(["# Plan", "", "Office moved", "", "from 1 November 2026 to 31 October 2026 the desk is open.", ""].join("\n")), [
      "2026-11-01>2026-10-31",
    ]);
  });

  it("a bare … to … is a period on a line that starts with a period label", () => {
    assert.deepEqual(found(doc("Dates: October 12, 2026 to October 10, 2026")), ["2026-10-12>2026-10-10"]);
    assert.deepEqual(found(doc("- **Trip dates:** 12 October 2026 to 10 October 2026")), ["2026-10-12>2026-10-10"]);
    assert.deepEqual(found(doc("Dates: October 12, 2026 to October 15, 2026")), []);
    assert.deepEqual(found(doc("Notes: October 12, 2026 to October 10, 2026")), []);
    assert.deepEqual(found(doc("We met on October 12, 2026. Dates: October 12, 2026 to October 10, 2026")), []);
  });

  it("a bare … to … is a period after a short label that ends in a span word (range-label)", () => {
    assert.deepEqual(found(doc("Sales period: October 1, 2025 to February 28, 2025")), ["2025-10-01>2025-02-28"]);
    assert.deepEqual(found(doc("- **Booking window:** 12 October 2026 to 10 October 2026")), ["2026-10-12>2026-10-10"]);
    assert.deepEqual(found(doc("Sales period: October 1, 2025 to February 28, 2026")), []);
    assert.deepEqual(found(doc("Sales figures: October 1, 2025 to February 28, 2025")), []);
    assert.deepEqual(found(doc("The figures for the whole sales period: October 1, 2025 to February 28, 2025")), []);
    assert.deepEqual(found(doc("Sales period: moved from October 1, 2025 to February 28, 2025")), []);
    assert.deepEqual(found(doc("Sales period: postponed from October 1, 2025 to February 28, 2025")), []);
  });

  it("a label that says what holds over the span (Supported, Support, Valid) heads a period too", () => {
    assert.deepEqual(found(doc("Supported: October 6, 2026 to October 5, 2025")), ["2026-10-06>2025-10-05"]);
    assert.deepEqual(found(doc("Security support: October 6, 2026 to October 5, 2025")), ["2026-10-06>2025-10-05"]);
    assert.deepEqual(found(doc("Valid: April 1, 2026 to March 31, 2026")), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(found(doc("Supported: October 6, 2026 to October 5, 2028")), []);
    assert.deepEqual(found(doc("Supported: moved from October 6, 2026 to October 5, 2025")), []);
  });

  it("a bare … to … is a period when both dates are full dates with weekdays", () => {
    const line = "Applications: Monday, October 5, 2026 to Wednesday, September 30, 2026";
    assert.deepEqual(found(doc(line)), ["2026-10-05>2026-09-30"]);
    assert.deepEqual(found(doc("The office is open Monday, October 5, 2026 to Wednesday, September 30, 2026.")), ["2026-10-05>2026-09-30"]);
    assert.deepEqual(found(doc("Applications: Monday, October 5, 2026 to Friday, October 30, 2026")), []);
  });

  it("a bare … to … without a label or with a weekday on one side only is not a period", () => {
    assert.deepEqual(found(doc("Applications: October 5, 2026 to September 30, 2026")), []);
    assert.deepEqual(found(doc("Applications: Monday, October 5, 2026 to September 30, 2026")), []);
    assert.deepEqual(found(doc("Applications: October 5, 2026 to Wednesday, September 30, 2026")), []);
    assert.deepEqual(found(doc("Applications: Monday, October 2026 to Wednesday, September 2026")), []);
  });

  it("a bare … to … in a change sentence stays silent, with a label or weekdays", () => {
    assert.deepEqual(found(doc("We moved the meeting October 5, 2026 to October 3, 2026.")), []);
    assert.deepEqual(found(doc("We moved the meeting Monday, October 5, 2026 to Saturday, October 3, 2026.")), []);
    assert.deepEqual(found(doc("Rescheduled: Monday, October 5, 2026 to Saturday, October 3, 2026")), []);
    assert.deepEqual(found(doc("The review was postponed Monday, October 5, 2026 to Saturday, October 3, 2026.")), []);
    assert.deepEqual(found(doc("Dates: changed October 12, 2026 to October 10, 2026")), []);
    assert.deepEqual(found(doc("The meeting was deferred Monday, October 5, 2026 to Saturday, October 3, 2026.")), []);
    assert.deepEqual(found(doc("The meeting was put off Monday, October 5, 2026 to Saturday, October 3, 2026.")), []);
    assert.deepEqual(found(doc("The meeting was pulled forward Monday, October 5, 2026 to Saturday, October 3, 2026.")), []);
  });

  it("times inside a period are read past", () => {
    assert.deepEqual(found(doc("2026年4月2日 10:00〜2026年4月1日 12:00"), ja), ["2026-04-02>2026-04-01"]);
  });

  it("two dates with words between them are not a period", () => {
    assert.deepEqual(found(doc("2026年4月1日、2026年3月1日の二回"), ja), []);
    assert.deepEqual(found(doc("Signed March 5, 2026 and March 3, 2026.")), []);
  });
});

describe("reversedReading", () => {
  it("compares two dated ends as written", () => {
    assert.deepEqual(reversedReading({ value: "2026-04-01" }, { value: "2026-03-31" }), { start: "2026-04-01", end: "2026-03-31" });
    assert.deepEqual(reversedReading({ value: "2026-04" }, { value: "2025-03" }), { start: "2026-04", end: "2025-03" });
    assert.equal(reversedReading({ value: "2026-04-01" }, { value: "2026-04-01" }), undefined);
  });

  it("reports a one-year range only when the year-end crossing reading is longer than the bound", () => {
    // 2026-12-31 から 2027-10-27 は YEAR_END_CROSSING_DAYS ちょうど、10-28 はそれを一日超える。
    assert.equal(YEAR_END_CROSSING_DAYS, 300);
    assert.equal(reversedReading({ value: "2026-12-31" }, { value: "10-27" }), undefined);
    assert.deepEqual(reversedReading({ value: "2026-12-31" }, { value: "10-28" }), { start: "2026-12-31", end: "2026-10-28" });
    assert.deepEqual(reversedReading({ value: "10-28" }, { value: "2027-12-31" }), undefined);
    assert.deepEqual(reversedReading({ value: "12-31" }, { value: "2027-01-02" }), undefined);
    assert.deepEqual(reversedReading({ value: "12-31" }, { value: "2027-03-01" }), undefined);
    assert.deepEqual(reversedReading({ value: "07-09" }, { value: "2026-07-08" }), { start: "2026-07-09", end: "2026-07-08" });
  });

  it("a weekday on the yearless end decides the year when it matches one reading, and is ignored when it matches neither", () => {
    assert.deepEqual(reversedReading({ value: "2026-12-28" }, { value: "01-04", weekday: 0 }), { start: "2026-12-28", end: "2026-01-04" });
    assert.equal(reversedReading({ value: "2026-12-28" }, { value: "01-04", weekday: 1 }), undefined);
    assert.equal(reversedReading({ value: "2026-12-28" }, { value: "01-04", weekday: 3 }), undefined);
    assert.deepEqual(reversedReading({ value: "2026-07-09" }, { value: "07-08", weekday: 5 }), { start: "2026-07-09", end: "2026-07-08" });
    assert.equal(reversedReading({ value: "2026-03-02" }, { value: "03-01", weekday: 1 }), undefined);
  });

  it("is undefined for a range not in order, both ends without a year, or a date the calendar does not have", () => {
    assert.equal(reversedReading({ value: "2026-07-09" }, { value: "07-10" }), undefined);
    assert.equal(reversedReading({ value: "12-28" }, { value: "01-04" }), undefined);
    assert.equal(reversedReading({ value: "2026-07-09" }, { value: "02-30" }), undefined);
    assert.equal(reversedReading({ value: "2026-07-09" }, { value: "02-29" }), undefined);
    assert.equal(reversedReading({ value: "2026-04" }, { value: "03-01" }), undefined);
    assert.equal(reversedReading({ value: "" }, { value: "" }), undefined);
    assert.equal(reversedReading({ value: "July 9" }, { value: "2026-07-08" }), undefined);
  });
});

describe("rangeFrameOf", () => {
  it("splits a lead and a joint at …", () => {
    assert.deepEqual(rangeFrameOf("from … to"), { lead: "from", joint: "to" });
    assert.deepEqual(rangeFrameOf("From…Up To"), { lead: "from", joint: "up to" });
  });

  it("is undefined without exactly two non-empty parts", () => {
    ["to", "", "from …", "… to", "from … to … end"].forEach((pattern) => assert.equal(rangeFrameOf(pattern), undefined, pattern));
  });
});

describe("withoutTrailingWeekday", () => {
  const weekdays = ["Tuesday", "Wednesday"];
  it("takes a weekday name and its comma off the end, whole words only", () => {
    assert.equal(withoutTrailingWeekday("to tuesday,", weekdays), "to");
    assert.equal(withoutTrailingWeekday("from wednesday", weekdays), "from");
    assert.equal(withoutTrailingWeekday("to", weekdays), "to");
    assert.equal(withoutTrailingWeekday("from wed.,", weekdays), "from");
    assert.equal(withoutTrailingWeekday("to tue,", weekdays), "to");
    assert.equal(withoutTrailingWeekday("to tu,", weekdays), "to tu,");
    assert.equal(withoutTrailingWeekday("to nottuesday,", weekdays), "to nottuesday,");
    assert.equal(withoutTrailingWeekday("to tuesday,", []), "to tuesday,");
    assert.equal(withoutTrailingWeekday("", weekdays), "");
  });
});

describe("afterSpanLabel", () => {
  const heads = ["period", "dates"];

  it("finds the text after a short label that ends in a span word", () => {
    assert.equal(afterSpanLabel("Sales period: October 1", heads), "Sales period:".length);
    assert.equal(afterSpanLabel("- **Sales Period:** October 1", heads), "- **Sales Period:".length);
    assert.equal(afterSpanLabel("Dates: October 1", heads), "Dates:".length);
    assert.equal(afterSpanLabel("Key trip dates：October 1", heads), "Key trip dates：".length);
  });

  it("gives undefined for a label that does not end in a span word, a sentence, or no colon", () => {
    assert.equal(afterSpanLabel("Sales figures: October 1", heads), undefined);
    assert.equal(afterSpanLabel("Superperiod: October 1", heads), undefined);
    assert.equal(afterSpanLabel("The figures for the whole sales period: October 1", heads), undefined);
    assert.equal(afterSpanLabel("Sales period October 1", heads), undefined);
    assert.equal(afterSpanLabel("Sales period: October 1", []), undefined);
    assert.equal(afterSpanLabel("", heads), undefined);
    assert.equal(afterSpanLabel(": October 1", heads), undefined);
  });
});

describe("date-range-reversed — a start word and an end word in one sentence", () => {
  const inContract = (source: string, adapter: LanguageAdapter = en): string[] =>
    runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), {}, false, "legal/contract")
      .findings.filter((finding) => finding.rule === RULE)
      .map((finding) => `${String(finding.values["start"])}>${String(finding.values["end"])}`);

  it("starts on … and ends on … that ends before it starts is reported, in a contract and a report", () => {
    const reversed = "The term starts on 1 April 2026 and ends on 31 March 2026.";
    assert.deepEqual(inContract(doc(reversed)), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(found(doc(reversed)), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(inContract(doc("The licence commences on 1 May 2026 and shall expire on 30 April 2026.")), ["2026-05-01>2026-04-30"]);
    assert.deepEqual(inContract(doc("This lease begins on June 1, 2026, and terminates on May 31, 2026.")), ["2026-06-01>2026-05-31"]);
    assert.deepEqual(inContract(doc("A period commencing on 1 April 2026 and ending on 31 March 2026 applies.")), ["2026-04-01>2026-03-31"]);
  });

  it("a start and an end in order are silent", () => {
    assert.deepEqual(inContract(doc("The term starts on 1 April 2026 and ends on 31 March 2027.")), []);
    assert.deepEqual(inContract(doc("This lease begins on June 1, 2026, and terminates on May 31, 2027.")), []);
  });

  it("two start words or two end words in the sentence leave the pair unread", () => {
    assert.deepEqual(inContract(doc("Phase 1 starts on 1 May 2026 and ends on 30 April 2026, and phase 2 starts on 1 June 2026.")), []);
    assert.deepEqual(inContract(doc("The term starts on 1 April 2026 and ends on 31 March 2026 unless it ends on an earlier date.")), []);
  });

  it("an end word of another subject, other words between the dates, or a date in another sentence is not a pair", () => {
    assert.deepEqual(inContract(doc("Phase 2 starts on 1 June 2026 and phase 1 ends on 31 May 2026.")), []);
    assert.deepEqual(inContract(doc("The term starts on 1 April 2026 or later and ends on 31 March 2026.")), []);
    assert.deepEqual(inContract(doc("The term starts on 1 April 2026. The trial ends on 31 March 2026.")), []);
    assert.deepEqual(inContract(doc("The term was signed on 1 April 2026 and ends on 31 March 2026.")), []);
    assert.deepEqual(inContract(doc("Payment depends on 1 April 2026 and ends on 31 March 2026.")), []);
  });

  it("Japanese: から開始し…に終了 and 開始日は…、終了日は… in one sentence", () => {
    assert.deepEqual(inContract(doc("本契約は、2026年4月1日から開始し、2026年3月31日に終了する。"), ja), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(inContract(doc("契約期間の開始日は2026年4月1日、終了日は2026年3月31日とする。"), ja), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(inContract(doc("本契約は、2026年4月1日から開始し、2027年3月31日に終了する。"), ja), []);
    assert.deepEqual(inContract(doc("本契約は、2026年4月1日から開始する。2026年3月31日に終了した旧契約は失効する。"), ja), []);
    assert.deepEqual(inContract(doc("開始日は2026年4月1日、終了日は2026年3月31日とし、更新後の開始日は別に定める。"), ja), []);
  });

  it("Japanese: an end word that modifies a noun (に終了した旧契約) is not the period's end; one that ends the predicate is", () => {
    assert.deepEqual(inContract(doc("本契約の開始日は2026年4月1日、2026年3月31日に終了した旧契約を引き継ぐ。"), ja), []);
    assert.deepEqual(inContract(doc("本契約は2026年4月1日から開始し、2026年3月31日に終了した旧契約を引き継ぐ。"), ja), []);
    assert.deepEqual(inContract(doc("本契約は2026年4月1日から開始し、2026年3月31日に終了し、以後は更新しない。"), ja), ["2026-04-01>2026-03-31"]);
    assert.deepEqual(inContract(doc("本契約は2026年4月1日から開始し、2026年3月31日をもって終了するものとする。"), ja), ["2026-04-01>2026-03-31"]);
  });
});

describe("occurrences", () => {
  const starts: StartEndWord[] = [
    { word: "starts", position: "before" },
    { word: "starts on", position: "before" },
  ];

  it("counts overlapping matches once, whole words only", () => {
    assert.equal(occurrences("the term starts on 1 april", starts), 1);
    assert.equal(occurrences("it starts on 1 may and phase 2 starts on 1 june", starts), 2);
    assert.equal(occurrences("the kickstarts on 1 may", starts), 0);
    assert.equal(occurrences("", starts), 0);
    assert.equal(occurrences("the term starts on 1 april", []), 0);
  });
});
