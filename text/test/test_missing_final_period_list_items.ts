import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { namedRuleRun } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// 「。」で終わらない段落（missing-final-period）: 「。」で閉じた箇条書きの項目も、文書が文を「。」で閉じる証として数える。例文はすべて自作。

const findingsOf = (source: string): readonly string[] => namedRuleRun("missing-final-period", source, ja).findings;

const OPEN = "審査の結果は郵送でお知らせしました";

/** 「。」で閉じた段落二つ、「。」の無い段落一つ、そのあとに箇条書き。 */
const documentWith = (items: readonly string[]): string =>
  [
    "このたびはお問い合わせをいただき、ありがとうございます。",
    OPEN,
    "## 条件",
    items.map((item) => `- ${item}`).join("\n"),
    "ご不明な点がありましたら、営業部の佐藤までお問い合わせください。",
  ].join("\n\n") + "\n";

describe("missing-final-period: 箇条書きの項目", () => {
  before(async () => {
    await ja.prepare?.({ pos: true });
  });

  it("項目まで「。」で閉じる文書では、段落の少ない文書でも「。」の無い段落を指す", () => {
    const items = ["有効期限は発行日から三十日です。", "お支払いは納品月の翌月末までにお振り込みください。", "仕様が変わる場合は、改めてお見積りします。"];
    assert.deepEqual(findingsOf(documentWith(items)), ["この段落は「。」で終わっていません（この文書の段落はふつう「。」で終わります。3 段落のうち 1 段落）"]);
  });

  it("「。」の無い項目は段落の書き方の証にしない（箇条書きは「。」を付けないことが多い）", () => {
    const items = ["有効期限は発行日から三十日とする", "お支払いは納品月の翌月末までに振り込む", "仕様が変わる場合は改めて見積もる"];
    assert.deepEqual(findingsOf(documentWith(items)), []);
  });

  it("文でない短い項目は「。」で閉じていても数えない", () => {
    assert.deepEqual(findingsOf(documentWith(["期限は三十日です。", "翌月末払いです。", "再見積します。"])), []);
  });
});
