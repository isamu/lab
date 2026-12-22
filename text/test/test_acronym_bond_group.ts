import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportedAcronyms } from "./rule-run.ts";
import { bondGroupSpans } from "../packages/chaff/src/detectors/bond-group.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";

// undefined-acronym: a chemical group written after a bond (--CNO group, --CNO基) with the symbols of its elements is a
// formula, not an acronym. Self-written text only.

const groupsIn = (text: string, nouns: readonly string[]): string[] => bondGroupSpans(text, nouns).map((span) => text.slice(span.start, span.end));

describe("bondGroupSpans", () => {
  it("element symbols after a double hyphen and before the noun group", () => {
    assert.deepEqual(groupsIn("where X is --H or a --CNO group, and Y is --CH2 groups", ["group", "groups"]), ["CNO", "CH2"]);
    assert.deepEqual(groupsIn("Xは--CNO基である", ["基"]), ["CNO"]);
  });

  it("not letters that are no element symbols, not without the bond or the noun", () => {
    assert.deepEqual(groupsIn("a --QRS group", ["group"]), []);
    assert.deepEqual(groupsIn("a CNO group and a -CNO group", ["group"]), []);
    assert.deepEqual(groupsIn("a --CNO flag", ["group"]), []);
    assert.deepEqual(groupsIn("a --CNO groupie", ["group"]), []);
    assert.deepEqual(groupsIn("a --CNO group", []), []);
  });
});

describe("undefined-acronym: a chemical group after a bond", () => {
  it("en: the group is no acronym; other letters still count", () => {
    const source = "# Probe\n\nThe arm has the formula where R is --H or a --CNO group. The QPV lab made it.\n";
    assert.deepEqual(reportedAcronyms(en, source), ["QPV"]);
  });

  it("ja: --CNO基", () => {
    assert.deepEqual(reportedAcronyms(ja, "# 試料\n\nRは--Hか--CNO基である。QPV研究所が作った。\n"), ["QPV"]);
  });
});
