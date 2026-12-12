import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { commaDispersion, toutenCounts } from "../packages/chaff/src/detectors/touten-uniformity.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter, Level } from "../packages/chaff/src/plugin.ts";

// touten-uniformity: nearly every sentence of the document carries the same number of 読点. A person's sentences vary
// (none in a short one, three in a long one); generated text keeps one or two in each. Self-written samples.

const RULE = "touten-uniformity";

const findings = (source: string, adapter: LanguageAdapter = ja, level?: Level, genre = "blog/essay") =>
  runRules(buildDocument("t.md", source, adapter), loadRules(adapter.id), level === undefined ? {} : { [RULE]: level }, true, genre).findings.filter(
    (finding) => finding.rule === RULE,
  );

const PLACES = ["駅の北", "川のそば", "坂の上", "公園の横", "橋の手前"];

/** n sentences, the i-th with commasOf(i) 読点, each long enough to be measured. */
const prose = (count: number, commasOf: (index: number) => number): string => {
  const sentences = Array.from({ length: count }, (_, index) => {
    const place = PLACES[index % PLACES.length] ?? "";
    const pieces = [`${String(index + 1)}日目は${place}まで歩いた`, ...Array.from({ length: commasOf(index) }, () => "それから少し休んで")];
    return `${pieces.join("、")}。`;
  });
  return ["# 散歩の記録", "", sentences.join(""), ""].join("\n");
};

const VARIED = [0, 2, 0, 1, 3, 0, 0, 1, 4, 0];

describe("commaDispersion", () => {
  it("is 0 when every sentence holds the same number of commas", () => {
    assert.equal(commaDispersion([1, 1, 1, 1]), 0);
  });
  it("is the variance over the mean", () => {
    assert.equal(commaDispersion([1, 3]), 0.5);
  });
  it("is undefined when no sentence holds a comma, or there is none", () => {
    assert.equal(commaDispersion([0, 0, 0]), undefined);
    assert.equal(commaDispersion([]), undefined);
  });
});

describe("toutenCounts", () => {
  it("counts 、 and ， outside quotations", () => {
    const doc = buildDocument("t.md", "# T\n\n今日は、朝から雨で、「ええ、そうです、本当に」と言われた。\n", ja);
    assert.deepEqual(toutenCounts(doc), [2]);
  });
  it("leaves out list items and very short sentences", () => {
    const doc = buildDocument("t.md", "# T\n\n- 項目の一つ目は、これです。\n\nはい、そう。\n\n本文の文は、ここに一つだけ書いてある。\n", ja);
    assert.deepEqual(toutenCounts(doc), [1]);
  });
});

describe("touten-uniformity", () => {
  it("reports a document whose every sentence holds one comma", () => {
    const found = findings(prose(24, () => 1));
    assert.equal(found.length, 1);
    assert.equal(found[0]?.values["count"], 0);
  });

  it("reports a document whose sentences hold one or two commas, nearly alike", () => {
    assert.equal(findings(prose(24, (index) => (index % 4 === 0 ? 2 : 1))).length, 1);
  });

  it("stays quiet when the count varies as a person's does", () => {
    assert.deepEqual(findings(prose(30, (index) => VARIED[index % VARIED.length] ?? 0)), []);
  });

  it("does not measure a document of fewer sentences than min_sentences", () => {
    assert.deepEqual(findings(prose(19, () => 1)), []);
  });

  it("does not run outside blog", () => {
    assert.deepEqual(
      findings(
        prose(24, () => 1),
        ja,
        undefined,
        "legal/contract",
      ),
      [],
    );
  });

  it("is a Japanese rule: English is not measured", () => {
    const english = ["# Walk", "", Array.from({ length: 24 }, (_, index) => `On day ${String(index + 1)}, we walked to the park.`).join(" "), ""].join("\n");
    assert.deepEqual(findings(english, en), []);
  });
});
