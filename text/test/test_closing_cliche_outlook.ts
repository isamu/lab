import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// A stock look at the future as the last line (今後ますます重要になるでしょう). All text here is self-written.
const matchedFor = (source: string, genre = "blog/tech"): string[] =>
  runRules(buildDocument("t.md", source, ja), loadRules(ja.id), {}, false, genre)
    .findings.filter((finding) => finding.rule === "closing-cliche")
    .map((finding) => String(finding.values?.["matched"] ?? ""));

const post = (last: string): string => `# 在庫の数え方\n\n毎朝、棚の数を数えています。\n\n数は表に書き込みます。\n\n${last}\n`;

describe("closing-cliche: a stock outlook as the last paragraph", () => {
  it("invalid: ends on an outlook that says nothing", () => {
    assert.deepEqual(matchedFor(post("在庫の管理は、今後ますます重要になるでしょう。")), ["ますます重要になるでしょう"]);
    assert.deepEqual(matchedFor(post("新しい数え方が広まるか、今後の動向に注目です。")), ["今後の動向に注目"]);
    assert.deepEqual(matchedFor(post("この分野には引き続き注目が必要です。")), ["引き続き注目"]);
    assert.deepEqual(matchedFor(post("より良い未来を共に築いていきましょう。")), ["より良い未来を共に"]);
  });

  it("valid: the same words mid-document are part of the argument", () => {
    const body =
      "# 在庫の数え方\n\n## 背景\n\n店が増えたので、数を合わせることは今後ますます重要になるでしょう。\n\n## 手順\n\n毎朝、棚の数を数えます。\n\n数は表に書き込みます。\n\n夕方に表を見直します。\n";
    assert.deepEqual(matchedFor(body), []);
  });

  it("valid: a closing that names what comes next", () => {
    assert.deepEqual(matchedFor(post("来月からは、夕方にも一度数えます。")), []);
  });

  it("valid: a report's 今後の課題 is not a genre the rule reads", () => {
    const report = "# 月次報告\n\n在庫の差は三件でした。\n\n## 今後の課題\n\n棚卸しの手順は、今後ますます重要になるでしょう。引き続き注目が必要です。\n";
    assert.deepEqual(matchedFor(report, "business/report"), []);
  });
});
