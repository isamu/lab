import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { buildDocument } from "../packages/chaff/src/document.ts";
import { loadRules } from "../packages/chaff/src/rule-load.ts";
import { runRules } from "../packages/chaff/src/run.ts";
import { adapter as en } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import type { LanguageAdapter } from "../packages/chaff/src/plugin.ts";

// email-stock-courtesy: one stock courtesy is politeness; two or more in one email is the stack a reader
// notices in a generated email. Self-written samples.

before(async () => {
  await en.prepare?.({ pos: true });
  await ja.prepare?.({ pos: true });
});

const findings = (source: string, genre = "business/email", adapter: LanguageAdapter = en) =>
  runRules(buildDocument("mail.md", source, adapter), loadRules(adapter.id), {}, true, genre).findings.filter(
    (finding) => finding.rule === "email-stock-courtesy",
  );

const generated = [
  "Hi Dana,",
  "",
  "I hope you're having a good week.",
  "",
  "Could we move Thursday's call to next week? If none of the times suit you, just let me know what works best.",
  "",
  "I apologize for any inconvenience this may cause, and I appreciate your flexibility.",
  "",
  "Best regards,",
  "Lee",
  "",
].join("\n");

describe("email-stock-courtesy", () => {
  it("reports every sentence of an email that stacks stock courtesies", () => {
    assert.deepEqual(
      findings(generated).map((finding) => finding.line),
      [3, 5, 7],
    );
  });

  it("counts a curly apostrophe and the British spelling", () => {
    const source = "I hope you’re having a great week.\n\nWe apologise for any inconvenience.\n";
    assert.equal(findings(source).length, 2);
  });

  it("counts an offer of help and a convenience as courtesies, beside the opener", () => {
    const reminder = [
      "Dear Ms Park,",
      "",
      "I hope this message finds you well.",
      "",
      "Invoice 12 was due on 1 October. For your convenience, the bank details are below.",
      "",
      "If anything is unclear, I'll be glad to help.",
      "",
    ].join("\n");
    assert.deepEqual(
      findings(reminder).map((finding) => finding.line),
      [3, 5, 7],
    );
    assert.equal(findings("We would be happy to help with the move.\n\nI hope this finds you well.\n").length, 2);
  });

  it("counts the plainer well-wishing and the valued-customer close", () => {
    const overdue = [
      "Dear Mr Ito,",
      "",
      "I hope you are well. Order 88 shipped on 2 May and the payment is now two weeks late.",
      "",
      "Could you confirm a date for the transfer?",
      "",
      "Thank you for your attention to this. We value working with you.",
      "",
    ].join("\n");
    assert.deepEqual(
      findings(overdue).map((finding) => finding.line),
      [3, 7, 7],
    );
    const variants = [
      "I hope you're doing well.",
      "I hope all is well with you.",
      "We really value our partnership.",
      "Thank you for your prompt attention.",
      "We appreciate your prompt response.",
    ];
    variants.forEach((sentence) => assert.equal(findings(`${sentence}\n\nI hope this email finds you well.\n`).length, 2, sentence));
  });

  it("leaves one courtesy alone", () => {
    assert.deepEqual(findings("Hi Dana,\n\nI hope this email finds you well. The invoice for October is attached; it is due on 14 November.\n"), []);
  });

  it("leaves a plain email alone", () => {
    const source = "Hi Dana,\n\nCould we move Thursday's call to Tuesday at 10? The draft needs two more days.\n\nLee\n";
    assert.deepEqual(findings(source), []);
  });

  it("does not count the phrases a human report also uses", () => {
    const source = "Reach out to the service desk if you have any questions. Staff can reach out to their manager first.\n";
    assert.deepEqual(findings(source), []);
  });

  it("does not run outside emails or on Japanese text", () => {
    assert.deepEqual(findings(generated, "blog/essay"), []);
    const handbook = "Please feel free to use this as a starting point. You should feel free to explore alternate strategies.\n";
    assert.deepEqual(findings(handbook, "business/report"), []);
    assert.deepEqual(findings("ご理解とご協力のほど、よろしくお願いいたします。ご不明な点はお気軽にお問い合わせください。\n", "business/email", ja), []);
  });
});
