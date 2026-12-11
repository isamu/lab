import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { firedRules } from "./rule-run.ts";
import { opensWithEmoji } from "../packages/chaff/src/detectors/emoji-bullet.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// emoji-bullet: list items that open with an emoji used as their bullet ("- ✅ 準備が早い"). Every example is self-written.

const RULE = "emoji-bullet";

const idsFor = (source: string, adapter: LanguageAdapter, genre = "blog/tech"): string[] => firedRules(adapter, source, genre);

const withList = (items: readonly string[], lead = "新しい受付の良い所は次のとおりです。"): string =>
  ["# 受付の変更", "", lead, "", ...items, "", "来週から切り替えます。", ""].join("\n");

before(async () => {
  await ja.prepare?.({ pos: true });
  await en.prepare?.({ pos: true });
});

describe("opensWithEmoji: an item whose first mark is an emoji", () => {
  const opened = ["- ✅ 準備が早い", "* 🚀 Fast", "1. 1️⃣ 準備", "- [ ] 📝 メモを書く", "- **✅ 速い**", "  - ⚠️ 注意", "+ 👨‍💻 開発者"];
  opened.forEach((item) => {
    it(`reads ${JSON.stringify(item)}`, () => assert.ok(opensWithEmoji(item)));
  });

  const plain = [
    "- 準備が早い ✅",
    "- → 次へ",
    "- ★ 重要",
    "- ✔ Done",
    "- Product™",
    "1. 手順",
    "",
    "- ✅ for approved",
    "- ✅ = 完了",
    "- ✅：完了",
    "- ✅ は完了の印",
    "- 🔄 means in progress",
  ];
  plain.forEach((item) => {
    it(`does not read ${JSON.stringify(item)}`, () => assert.ok(!opensWithEmoji(item)));
  });
});

describe("emoji-bullet through the rule", () => {
  it("reports Japanese items that open with an emoji", () => {
    assert.ok(idsFor(withList(["- ✅ 準備が早い", "- 🚀 受付が速い", "- 💡 案内が分かりやすい"]), ja).includes(RULE));
  });

  it("reports keycap digits used as the numbers of a list", () => {
    assert.ok(idsFor(withList(["- 1️⃣ 申込書を書く", "- 2️⃣ 窓口に出す", "- 3️⃣ 控えを受け取る"]), ja).includes(RULE));
  });

  it("reports English items that open with an emoji", () => {
    const source = withList(["- ✅ Faster setup", "- 🚀 Shorter queues", "- 💡 Clearer signs"], "The new desk brings three things.").replace(
      "# 受付の変更",
      "# The new desk",
    );
    assert.ok(idsFor(source.replace("来週から切り替えます。", "It opens next week."), en).includes(RULE));
  });

  it("leaves two emoji items alone at the normal level", () => {
    assert.ok(!idsFor(withList(["- ✅ 準備が早い", "- 受付が速い", "- 💡 案内が分かりやすい"]), ja).includes(RULE));
  });

  it("leaves emoji at the end of items alone", () => {
    assert.ok(!idsFor(withList(["- 準備が早い ✅", "- 受付が速い 🚀", "- 案内が分かりやすい 💡"]), ja).includes(RULE));
  });

  it("leaves text symbols used as bullets alone", () => {
    assert.ok(!idsFor(withList(["- → 準備が早い", "- ★ 受付が速い", "- ■ 案内が分かりやすい"]), ja).includes(RULE));
  });

  it("leaves a legend that explains each emoji alone", () => {
    const source = withList(["- ✅ for approved", "- ⚡ for urgent", "- ⏸️ for paused", "- 🔄 for in progress"], "Mark each item with one of these.");
    assert.ok(!idsFor(source, en).includes(RULE));
  });

  it("leaves quoted items alone", () => {
    assert.ok(!idsFor(withList(["> - ✅ 準備が早い", "> - 🚀 受付が速い", "> - 💡 案内が分かりやすい"]), ja).includes(RULE));
  });

  it("leaves items in a code block alone", () => {
    assert.ok(!idsFor(withList(["```markdown", "- ✅ 準備が早い", "- 🚀 受付が速い", "- 💡 案内が分かりやすい", "```"]), ja).includes(RULE));
  });
});
