import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { adapter } from "../packages/lang-en/src/index.ts";
import { adapter as ja } from "../packages/lang-ja/src/index.ts";

// An aside in parentheses that stands between sentences and holds two or more whole sentences: the splitter keeps a
// bracket pair in one sentence, so the sentences inside were read as one. Self-written text.

const textsOf = (source: string): string[] => adapter.segment(source).sentences.map((sentence) => sentence.text);

describe("sentences inside an aside that stands on its own", () => {
  it("cuts at each sentence end inside the brackets; the brackets stay on the first and the last sentence", () => {
    assert.deepEqual(textsOf("We met twice. (The first talk went well. The second one did not, so we tried again in May.)"), [
      "We met twice.",
      "(The first talk went well.",
      "The second one did not, so we tried again in May.)",
    ]);
    assert.deepEqual(textsOf("We met twice. (Was it enough? Nobody knows! We will meet again.)"), [
      "We met twice.",
      "(Was it enough?",
      "Nobody knows!",
      "We will meet again.)",
    ]);
  });

  it("cuts a hard-wrapped aside too, and keeps the spans on the source", () => {
    const source = "We met twice.\n(The first talk went\nwell. But the second one did\nnot.)";
    const sentences = adapter.segment(source).sentences;
    assert.deepEqual(
      sentences.map((sentence) => sentence.text),
      ["We met twice.", "(The first talk went\nwell.", "But the second one did\nnot.)"],
    );
    sentences.forEach((sentence) => assert.equal(source.slice(sentence.span.start, sentence.span.end), sentence.text));
  });

  it("does not cut at an abbreviation or an initial inside the brackets", () => {
    assert.deepEqual(textsOf("We met twice. (The U.S. team agreed. Dr. Lee did not.)"), ["We met twice.", "(The U.S. team agreed.", "Dr. Lee did not.)"]);
    assert.deepEqual(textsOf("We met twice. (The team met Dr. Lee in May.)"), ["We met twice.", "(The team met Dr. Lee in May.)"]);
  });

  it("leaves an aside with one sentence, or one whose last part is no sentence", () => {
    assert.deepEqual(textsOf("We met twice. (The second talk went well.)"), ["We met twice.", "(The second talk went well.)"]);
    assert.deepEqual(textsOf("We met twice. (The talk went well. See the notes)"), ["We met twice.", "(The talk went well. See the notes)"]);
  });

  it("leaves a part that does not start a new sentence", () => {
    assert.deepEqual(textsOf("We met twice. (The talk ran long. and nobody minded.)"), ["We met twice.", "(The talk ran long. and nobody minded.)"]);
  });

  it("leaves an aside the splitter ran into the next sentence: the aside does not fill the span", () => {
    assert.deepEqual(textsOf("We met twice. (It worked. We know.) Then we left."), ["We met twice.", "(It worked. We know.) Then we left."]);
  });

  it("leaves an aside inside a sentence, and brackets that close before the end", () => {
    assert.deepEqual(textsOf("The plan (it worked. We know.) was kept."), ["The plan (it worked. We know.) was kept."]);
    assert.deepEqual(textsOf("We met twice. (It worked. We know.) and (it held.)"), ["We met twice.", "(It worked. We know.) and (it held.)"]);
  });

  it("leaves Japanese as it was: the change is in the English adapter only", () => {
    const source = "会議は二回開いた。（一回目は順調だった。二回目は延期した。）次回は五月に開く。";
    assert.deepEqual(
      ja.segment(source).sentences.map((sentence) => sentence.text),
      ["会議は二回開いた。", "（一回目は順調だった。二回目は延期した。）次回は五月に開く。"],
    );
  });
});
