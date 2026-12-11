import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { firedRules } from "./rule-run.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// assistant-residue in Japanese: a chat reply's opener (もちろんです！) in the first paragraph, its offer to do more
// (ご希望があれば〜しましょうか？) in the last, and the flattery it opens with (鋭い視点ですね). Every example is self-written.

const RULE = "assistant-residue";

const fires = (source: string, genre = "blog/tech"): boolean => firedRules(ja, source, genre).includes(RULE);

const MENU = "月曜は魚、火曜は豆腐、水曜は鶏肉にします。買い物は日曜にまとめます。";

before(async () => {
  await ja.prepare?.({ pos: true });
});

describe("assistant-residue (ja): the offer at the end of a pasted reply", () => {
  it("reports an offer to do more closing the document", () => {
    assert.ok(fires(`# 献立の案\n\n${MENU}\n\nご希望があれば、量も変えられます。一週間分の分量に直しましょうか？\n`));
    assert.ok(fires(`# 献立の案\n\n${MENU}\n\n必要であれば、買い物の一覧も作成できます。ご希望があれば、お知らせください。\n`));
  });

  it("leaves the same words in the middle of the document alone", () => {
    assert.ok(!fires(`# 献立の案\n\n一週間分の分量に直しましょうか？${MENU}\n\n残りは冷凍します。\n`));
  });

  it("leaves a blog that closes on one rhetorical 〜ましょうか？ alone", () => {
    assert.ok(!fires(`# 献立の案\n\n${MENU}\n\nさあ、今週も始めましょうか？\n`));
  });

  it("leaves one offer people also write alone", () => {
    assert.ok(!fires(`# 見積もり\n\n${MENU}\n\n必要であれば、担当までご連絡ください。\n`, "business/report"));
  });

  it("leaves an email's offer alone", () => {
    assert.ok(!fires(`# 献立の件\n\n${MENU}\n\n必要であれば、買い物の一覧も作成できます。ご希望があれば、一週間分に直しましょうか？\n`, "business/email"));
  });
});

describe("assistant-residue (ja): the opener of a pasted reply", () => {
  it("reports a reply's opener in the first paragraph", () => {
    assert.ok(fires(`# 献立\n\nもちろんです！以下に三日分の献立をまとめました。\n\n${MENU}\n`));
  });

  it("leaves the word later in the document alone", () => {
    assert.ok(!fires(`# 献立\n\n${MENU}\n\n魚が苦手な人もいます。もちろんです！と答えた人は一人でした。\n\n残りは冷凍します。\n`));
  });
});

describe("assistant-residue (ja): flattery", () => {
  it("reports two flattering lines together", () => {
    assert.ok(fires("# 返事\n\nかなり鋭い視点ですね。素晴らしい着眼点です。まず費用から見ます。\n"));
  });

  it("leaves one alone", () => {
    assert.ok(!fires("# 返事\n\nかなり鋭い視点ですね。まず費用から見ます。\n"));
  });
});
