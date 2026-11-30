import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { htmlToMarkdown } from "../packages/chaff/src/html/html-markdown.ts";
import { withUnderlinesEscaped } from "../packages/chaff/src/html/html-underlines.ts";

describe("withUnderlinesEscaped", () => {
  it("escapes a run of - or = directly under a line of text", () => {
    assert.deepEqual(withUnderlinesEscaped(["Sent by the office.", "-----"]), ["Sent by the office.", "\\-----"]);
    assert.deepEqual(withUnderlinesEscaped(["Sent by the office.", "====="]), ["Sent by the office.", "\\====="]);
    assert.deepEqual(withUnderlinesEscaped(["Sent by the office.", "--"]), ["Sent by the office.", "\\--"]);
    assert.deepEqual(withUnderlinesEscaped(["- an item", "---"]), ["- an item", "\\---"]);
  });

  it("escapes a run under an escaped run, which is text once escaped", () => {
    assert.deepEqual(withUnderlinesEscaped(["Sent by the office.", "-----", "====="]), ["Sent by the office.", "\\-----", "\\====="]);
  });

  it("escapes a run under a paragraph of = signs, which Markdown reads as text", () => {
    assert.deepEqual(withUnderlinesEscaped(["", "=====", "-----"]), ["", "=====", "\\-----"]);
  });

  it("keeps a run after a blank line, a heading, a thematic break, or at the start", () => {
    assert.deepEqual(withUnderlinesEscaped(["-----", "Text."]), ["-----", "Text."]);
    assert.deepEqual(withUnderlinesEscaped(["Text.", "", "-----"]), ["Text.", "", "-----"]);
    assert.deepEqual(withUnderlinesEscaped(["## Notice", "-----"]), ["## Notice", "-----"]);
    assert.deepEqual(withUnderlinesEscaped(["#", "-----"]), ["#", "-----"]);
    assert.deepEqual(withUnderlinesEscaped(["", "-----", "-----"]), ["", "-----", "-----"]);
    assert.deepEqual(withUnderlinesEscaped(["", "* * *", "====="]), ["", "* * *", "====="]);
    assert.deepEqual(withUnderlinesEscaped(["", "___", "---"]), ["", "___", "---"]);
  });

  it("keeps a line that is not only - or =", () => {
    ["- - -", "-=-=-", "--- end", "Text -----", "#####", "***", "___", "\\-----"].forEach((line) =>
      assert.deepEqual(withUnderlinesEscaped(["Text.", line]), ["Text.", line]),
    );
  });

  it("keeps the lines of a fenced code block, fences included", () => {
    const code = ["Before.", "```", "a = 1", "-----", "```", "-----"];
    assert.deepEqual(withUnderlinesEscaped(code), code);
    const longer = ["````", "```", "x", "---", "````", "after", "---"];
    assert.deepEqual(withUnderlinesEscaped(longer), [...longer.slice(0, -1), "\\---"]);
  });

  it("keeps an empty list empty and every line of a page without runs", () => {
    assert.deepEqual(withUnderlinesEscaped([]), []);
    assert.deepEqual(withUnderlinesEscaped(["", "Text.", "", "More text."]), ["", "Text.", "", "More text."]);
  });
});

describe("withUnderlinesEscaped, through htmlToMarkdown", () => {
  it("keeps a separator a mail template writes as text, so the lines above it stay a paragraph", () => {
    const template =
      "<html><body><main><h1>Mail</h1><p>Thank you for using the service.<br>This address cannot take replies.<br>----------<br>Sent by the office<br>----------<br></p><p>Next template.</p></main></body></html>";
    assert.equal(
      htmlToMarkdown(template),
      "# Mail\n\nThank you for using the service.\nThis address cannot take replies.\n\\----------\nSent by the office\n\\----------\n\nNext template.\n",
    );
  });

  it("keeps a separator after a blank line, and a <hr>, as they were", () => {
    assert.equal(htmlToMarkdown("<html><body><main><p>One.</p><p>-----</p><hr><p>Two.</p></main></body></html>"), "One.\n\n-----\n\nTwo.\n");
  });

  it("keeps a run inside code as written", () => {
    assert.equal(htmlToMarkdown("<html><body><main><p>Run:</p><pre><code>title\n-----</code></pre></main></body></html>"), "Run:\n\n```\ntitle\n-----\n```\n");
  });
});
