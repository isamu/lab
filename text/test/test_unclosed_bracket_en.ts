import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";
import { unmarkUnclosedBrackets } from "../packages/lang-en/src/unclosed-bracket.ts";

// An opening bracket the writer never closes: the splitter kept every sentence after it, to the end of the paragraph,
// in one sentence. Self-written text.

const textsOf = (source: string): string[] => adapter.segment(source).sentences.map((sentence) => sentence.text);

describe("an opening bracket that is never closed", () => {
  it("does not keep the sentences after it together", () => {
    assert.deepEqual(textsOf("Do not amend the voucher to change the payment method (card to cash, or cash to card. If you were paid twice, tell the team."), [
      "Do not amend the voucher to change the payment method (card to cash, or cash to card.",
      "If you were paid twice, tell the team.",
    ]);
    assert.deepEqual(textsOf("Pick a route [north or south. Both are open. The ferry is not."), [
      "Pick a route [north or south.",
      "Both are open.",
      "The ferry is not.",
    ]);
  });

  it("cuts after an unclosed bracket that holds a closed link or pair", () => {
    assert.deepEqual(textsOf("Change the method ([card to cash](#cash) or back. Then send it again."), [
      "Change the method ([card to cash](#cash) or back.",
      "Then send it again.",
    ]);
  });

  it("keeps the spans on the source", () => {
    const source = "It failed (twice, in fact.\nWe tried again. It held.";
    const sentences = adapter.segment(source).sentences;
    assert.deepEqual(
      sentences.map((sentence) => sentence.text),
      ["It failed (twice, in fact.", "We tried again.", "It held."],
    );
    sentences.forEach((sentence) => assert.equal(source.slice(sentence.span.start, sentence.span.end), sentence.text));
  });

  it("leaves a bracket pair that closes, inside a sentence or standing between sentences", () => {
    assert.deepEqual(textsOf("The plan (it worked. We know.) was kept. Then we left."), ["The plan (it worked. We know.) was kept.", "Then we left."]);
    assert.deepEqual(textsOf("We met twice. (The first talk went well. The second one did not.)"), [
      "We met twice.",
      "(The first talk went well.",
      "The second one did not.)",
    ]);
    assert.deepEqual(textsOf("See [the notes. They help.] for more. Then stop."), ["See [the notes. They help.] for more.", "Then stop."]);
  });

  it("replaces only the opening brackets after the last closing one of their kind, and keeps the length", () => {
    assert.equal(unmarkUnclosedBrackets("a (b) c (d. E"), "a (b) c -d. E");
    assert.equal(unmarkUnclosedBrackets("a (b (c) d. E"), "a (b (c) d. E");
    assert.equal(unmarkUnclosedBrackets("a (b [c. D {e"), "a -b -c. D -e");
    assert.equal(unmarkUnclosedBrackets("a) b. C"), "a) b. C");
    assert.equal(unmarkUnclosedBrackets(""), "");
    assert.equal(unmarkUnclosedBrackets("(("), "--");
    assert.equal(unmarkUnclosedBrackets("x ) ( y"), "x ) - y");
  });

  it("cuts an English paragraph in a Japanese document the same way, and a Japanese paragraph too", () => {
    const english = "It failed (twice, in fact. We tried again. It held.";
    assert.deepEqual(
      ja.segment(english).sentences.map((sentence) => sentence.text),
      textsOf(english),
    );
    const japanese = "支払方法を変える場合(カードから現金へ。払い過ぎたときは連絡する。";
    assert.deepEqual(
      ja.segment(japanese).sentences.map((sentence) => sentence.text),
      ["支払方法を変える場合(カードから現金へ。", "払い過ぎたときは連絡する。"],
    );
  });
});
