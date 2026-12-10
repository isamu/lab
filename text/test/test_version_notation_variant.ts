import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { versionMentionsIn, versionNotationVariants } from "../packages/chaff/src/structure/version-notation.ts";

// version-notation-variant: one version written two ways (2.4.0 and v2.4.0, 3.0.0 and 3.0). Every example is self-written.

const variants = (text: string): string[] =>
  versionNotationVariants(versionMentionsIn(text)).map((found) => `${found.written}<${found.usual}@${String(found.offset)}`);
const reported = (source: string, adapter = en): readonly string[] =>
  namedRuleRun("version-notation-variant", source, adapter, "a.md", "technical/readme").findings;

describe("version-notation-variant", () => {
  it("reports v2.4.0 in a document that writes 2.4.0, and the other way round", () => {
    assert.deepEqual(variants("## 2.4.0\n\n## 2.3.0\n\nUpdate to v2.4.0 now."), ["v2.4.0<2.4.0@30"]);
    assert.deepEqual(variants("## v2.4.0\n\n## v2.3.0\n\nUpdate to 2.4.0 now."), ["2.4.0<v2.4.0@32"]);
  });

  it("reports a lone 3.0 in a document that writes 3.0.0 at least twice", () => {
    assert.deepEqual(variants("## 3.0.0\n\n## 2.6.0\n\n3.0.0 is out. Please update to 3.0 before then."), ["3.0<3.0.0@51"]);
    assert.deepEqual(variants("## 3.0.0\n\n## 2.6.0\n\n3.0.0 を公開しました。3.0 へ更新してください。"), ["3.0<3.0.0@34"]);
  });

  it("does not report two-part names of release lines (Go 1.23, OAS 3.1), or 3.0 when 3.0.0 is written once", () => {
    assert.deepEqual(variants("## 1.23.0\n\n1.23.0 is out. Go 1.23 adds iterators. In Go 1.23, timers changed."), []);
    assert.deepEqual(variants("## 3.1.0\n\n## 3.0.0\n\n3.1.0 and 3.0.0 differ. OAS 3.1 drops nullable; OAS 3.0 keeps it."), []);
    assert.deepEqual(variants("## 3.0.0\n\n## 2.6.0\n\nPlease update to 3.0 before then."), []);
  });

  it("does not report a version written in one form, a tie, or a decimal with no three-part form", () => {
    assert.deepEqual(variants("## 2.4.0\n\n## 2.3.0\n\nUpdate to v2.5.0 now."), []);
    assert.deepEqual(variants("Install v2.4.0, or keep 2.4.0."), []);
    assert.deepEqual(variants("## 2.4.0\n\nThe file is 3.5 MB, and 2.0 is the ratio."), []);
    assert.deepEqual(variants(""), []);
  });

  it("does not read numbers joined to a word, in a path, or in four parts", () => {
    assert.deepEqual(versionMentionsIn("dev2.4.0 2.4.0rc /v2.4.0/ 192.168.0.1 2.4.0-beta.1 v2.4.0."), [
      { offset: 51, line: 0, written: "v2.4.0", full: "2.4.0", form: "v" },
    ]);
    assert.deepEqual(versionMentionsIn("3.0kg 3.0 x"), [{ offset: 6, line: 0, written: "3.0", full: "3.0.0", form: "short" }]);
  });

  it("does not report a version far from its usual form, or inside a quoted title", () => {
    const far = `## 1.9.0\n\n## 1.8.0\n${"\nAnother project's report.\n".repeat(30)}\nReady to release v1.9.0.`;
    assert.deepEqual(variants(far), []);
    assert.deepEqual(variants("## 3.0.0\n\n## 2.0.0\n\n(1) \u201CMirador v3.0.0 is released\u201D. 2020."), []);
    assert.deepEqual(variants("## 3.0.0\n\n## 2.0.0\n\n\u201CMirador\u201D v3.0.0 is out."), ["v3.0.0<3.0.0@30"]);
  });

  it("runs through the rule in both languages, leaving code alone", () => {
    assert.deepEqual(reported("# Changelog\n\n## 4.2.0 - 2026-10-06\n\n## 4.1.0 - 2026-07-07\n\nIf you use 4.0.0 or earlier, update to v4.2.0.\n"), [
      '"v4.2.0" is written "4.2.0" elsewhere in the document',
    ]);
    assert.deepEqual(
      reported("# 変更履歴\n\n## 2.4.0（2026年10月6日）\n\n## 2.3.0（2026年7月7日）\n\n2.2.0 以前の版をお使いの方は、v2.4.0 へ更新してください。\n", ja),
      ["「v2.4.0」は、ほかの所では「2.4.0」と書いています"],
    );
    assert.deepEqual(reported("# Changelog\n\n## 4.2.0 - 2026-10-06\n\n## 4.1.0 - 2026-07-07\n\nRun `git checkout v4.2.0` to try it.\n"), []);
  });
});
