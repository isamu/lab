import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { quotedWordLabels } from "../packages/chaff/src/detectors/acronym-word-label.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// undefined-acronym: a label the sentence itself introduces in quotes as the short form of a word it also quotes
// ("SHOULD" … "SHLD-X"). Self-written text only.

describe("quotedWordLabels", () => {
  it("letters drawn in order from a quoted word earlier in the sentence", () => {
    assert.deepEqual([...quotedWordLabels(['Lines using "OPTIONAL" are tagged "OPTL-X", and "ADVISED" ones "ADV-X".'])], ["OPTL", "ADV"]);
    assert.deepEqual([...quotedWordLabels(["「OPTIONAL」を含む行には「OPTL-X」を付ける。"])], ["OPTL"]);
  });

  it("not letters the quoted word does not hold in order, not letters quoted first, not unquoted letters", () => {
    assert.deepEqual([...quotedWordLabels(['Lines using "OPTIONAL" are tagged "OPX-X".'])], []);
    assert.deepEqual([...quotedWordLabels(['Lines tagged "OPTL-X" use "OPTIONAL".'])], []);
    assert.deepEqual([...quotedWordLabels(['Lines using "OPTIONAL" are tagged OPTL-X.'])], []);
    assert.deepEqual([...quotedWordLabels(['The "OPTIONAL" and "OPTIONAL" lines.', ""])], []);
  });
});

describe("undefined-acronym: a label introduced as the short form of a quoted word", () => {
  it("en: the labels are explained where they are introduced; other letters still count", () => {
    const source =
      '# Labels\n\nThe Quay Port Village (QPV) writes the rules.\n\nLines using "OPTIONAL" are tagged "OPTL-X", and "ADVISED" ones "ADV-X".\n\nThe gate opens late (OPTL-4, ADV-2). The HDK checks it.\n';
    assert.deepEqual(reportedAcronyms(en, source), ["HDK"]);
  });

  it("ja: 「OPTIONAL」の行に付ける「OPTL-X」", () => {
    const source = "# 規則\n\n港湾村落（QPV）が規則を書く。\n\n「OPTIONAL」を含む行には「OPTL-X」を付ける。\n\n門は遅く開く（OPTL-4）。HDKが確かめる。\n";
    assert.deepEqual(reportedAcronyms(ja, source), ["HDK"]);
  });
});
