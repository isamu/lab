import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parse } from "yaml";
import {
  ISSUE_BODY_LIMIT,
  JUDGE_CASES_ID,
  JUDGE_CASES_TITLE,
  bodyOf,
  judgeBodyOf,
  markedId,
  markerOf,
  openCaseOf,
  planIssues,
  planSummary,
  titleOf,
  type CaseProblem,
  type CorpusCase,
  type ExistingIssue,
} from "../scripts/corpus-cases-plan.ts";

// chaff-corpus の未解決の case（false-positive / missed）を lab の issue 一つずつに保つ計画。開く・更新する・閉じる・触らない。

const DOCUMENT = "docs/en/business/report/q3.md";

const expectedYaml = (findings: string): unknown => parse(["id: q3", "chaff: 0.33.0", "findings:", findings].join("\n"));

const FALSE_POSITIVE = [
  "  - rule: undefined-acronym",
  "    line: 18",
  "    text: TTS.",
  "    verdict: false-positive",
  "    note: expanded in the footer",
].join("\n");
const MISSED = ["  - rule: numbering-gap", "    line: 40", "    what: section 4 is followed by section 6", "    verdict: missed"].join("\n");
const CORRECT = ["  - rule: cliche", "    line: 35", "    text: on the same page", "    verdict: correct"].join("\n");
const JUDGE = ["  - rule: test:invented-detail", "    line: 22", "    text: 42 percent of readers", "    verdict: false-positive"].join("\n");
const JUDGE_MISSED = ["  - rule: test:moral-ending", "    line: 50", "    what: the closing lesson", "    verdict: missed"].join("\n");
const READING = ["  - rule: cliche", "    line: 12", "    text: at the end of the day", "    verdict: false-positive", "    needs: reading"].join("\n");

const HASH = "5fde570c07f531ecb7fb3135a0476d5606c21bf60b9454819dcb3195b165c472";
const OTHER_HASH = "7d01a729c6a2fc0e0921ad7edc5f992fad0ac7f42eef3daec578e6e66c3e4ea6";
const HASHED_FALSE_POSITIVE = [
  "  - rule: undefined-acronym",
  "    line: 18",
  `    sha256: ${HASH}`,
  "    verdict: false-positive",
  "    note: expanded in the footer",
].join("\n");
const HASHED_CORRECT = ["  - rule: cliche", "    line: 35", `    sha256: ${OTHER_HASH}`, "    verdict: correct"].join("\n");
const HASHED_JUDGE = ["  - rule: test:invented-detail", "    line: 22", `    sha256: ${OTHER_HASH}`, "    verdict: false-positive"].join("\n");
const HASHED_DOCUMENT = "docs/en/business/report/q3.yaml";

const caseOf = (findings: string): CorpusCase | CaseProblem => openCaseOf(expectedYaml(findings), "q3", DOCUMENT);

const openCase = (findings: string): CorpusCase => {
  const result = caseOf(findings);
  if ("problem" in result) throw new Error(result.problem);
  return result;
};

const problemOf = (result: CorpusCase | CaseProblem): string => {
  assert.ok("problem" in result, "expected a problem, got a case");
  return result.problem;
};

const issueFor = (corpusCase: CorpusCase, overrides: Partial<ExistingIssue> = {}): ExistingIssue => ({
  number: 7,
  title: titleOf(corpusCase),
  body: bodyOf(corpusCase),
  state: "OPEN",
  ...overrides,
});

describe("openCaseOf", () => {
  it("keeps the false-positive and missed entries, sorted by line, and drops correct ones", () => {
    const result = openCase([MISSED, CORRECT, FALSE_POSITIVE].join("\n"));
    assert.deepEqual(result.entries, [
      { verdict: "false-positive", rule: "undefined-acronym", line: 18, text: "TTS.", note: "expanded in the footer" },
      { verdict: "missed", rule: "numbering-gap", line: 40, text: "section 4 is followed by section 6" },
    ]);
    assert.equal(result.expectedPath, "expected/q3.yaml");
    assert.equal(result.documentPath, DOCUMENT);
  });

  it("gives a case with no entries when every finding is correct or there are none", () => {
    assert.deepEqual(openCase(CORRECT).entries, []);
    const empty = openCaseOf(parse("id: q3\nchaff: 0.33.0\n"), "q3", undefined);
    assert.ok(!("problem" in empty));
    assert.deepEqual(empty.entries, []);
    assert.equal(empty.documentPath, undefined);
  });

  it("calls a malformed file a problem instead of a case", () => {
    assert.match(problemOf(openCaseOf("just text", "q3", DOCUMENT)), /not a mapping/u);
    assert.match(problemOf(openCaseOf(null, "q3", DOCUMENT)), /not a mapping/u);
    assert.match(problemOf(openCaseOf(parse("id: other\nfindings: []"), "q3", DOCUMENT)), /id is not "q3"/u);
    assert.match(problemOf(openCaseOf(parse("id: q3\nfindings: nope"), "q3", DOCUMENT)), /not a list/u);
    assert.match(problemOf(openCaseOf(parse("id: q3\nfindings:"), "q3", DOCUMENT)), /not a list/u);
  });

  it("calls the whole file a problem when one entry is malformed, so its issue is not closed by mistake", () => {
    const cases: readonly [string, RegExp][] = [
      ["  - plain string", /findings\[1\] is not a mapping/u],
      ["  - line: 3\n    text: x\n    verdict: false-positive", /no rule/u],
      ["  - rule: r\n    line: 0\n    text: x\n    verdict: false-positive", /no positive line/u],
      ["  - rule: r\n    line: 2.5\n    text: x\n    verdict: false-positive", /no positive line/u],
      ["  - rule: r\n    line: 3\n    text: x\n    verdict: wrong", /unknown verdict/u],
      ["  - rule: r\n    line: 3\n    verdict: false-positive", /no text/u],
      ["  - rule: r\n    line: 3\n    text: x\n    verdict: missed", /no what/u],
      ["  - rule: r\n    line: 3\n    text: x\n    verdict: false-positive\n    note: [a, list]", /note that is not text/u],
      [`  - rule: r\n    line: 3\n    text: x\n    sha256: ${HASH}\n    verdict: false-positive`, /both text and sha256/u],
      ["  - rule: r\n    line: 3\n    sha256: abc123\n    verdict: false-positive", /sha256 that is not 64 lowercase hex digits/u],
      [`  - rule: r\n    line: 3\n    sha256: ${HASH.toUpperCase()}\n    verdict: correct`, /sha256 that is not 64 lowercase hex digits/u],
      ["  - rule: r\n    line: 3\n    sha256: 12345\n    verdict: false-positive", /sha256 that is not 64 lowercase hex digits/u],
      ["  - rule: r\n    line: 3\n    sha256:\n    verdict: false-positive", /sha256 that is not 64 lowercase hex digits/u],
      ["  - rule: r\n    line: 3\n    text: [a, list]\n    verdict: false-positive", /no text or sha256/u],
    ];
    cases.forEach(([finding, pattern]) => {
      const result = caseOf([FALSE_POSITIVE, finding].join("\n"));
      assert.ok("problem" in result, finding);
      assert.match(result.problem, pattern);
    });
  });
});

describe("a document that may not be redistributed (findings known by sha256)", () => {
  const hashedCase = (findings: string): CorpusCase => {
    const result = openCaseOf(expectedYaml(findings), "q3", HASHED_DOCUMENT);
    if ("problem" in result) throw new Error(result.problem);
    return result;
  };

  it("reads a file whose findings keep sha256 instead of text, and keeps its open entries", () => {
    const result = hashedCase([HASHED_CORRECT, MISSED, HASHED_FALSE_POSITIVE].join("\n"));
    assert.deepEqual(result.entries, [
      { verdict: "false-positive", rule: "undefined-acronym", line: 18, sha256: HASH, note: "expanded in the footer" },
      { verdict: "missed", rule: "numbering-gap", line: 40, text: "section 4 is followed by section 6" },
    ]);
  });

  it("orders two hashed entries on one line by their hash", () => {
    const second = HASHED_FALSE_POSITIVE.replace(HASH, OTHER_HASH);
    const result = hashedCase([second, HASHED_FALSE_POSITIVE].join("\n"));
    assert.deepEqual(
      result.entries.map((entry) => ("sha256" in entry ? entry.sha256 : "")),
      [HASH, OTHER_HASH],
    );
  });

  it("says the text is not shown, and puts neither text nor hash in the issue", () => {
    const body = bodyOf(hashedCase(HASHED_FALSE_POSITIVE));
    assert.ok(
      body.includes("**false-positive** `undefined-acronym`, line 18: (text not shown: the document may not be redistributed) — expanded in the footer"),
    );
    assert.ok(!body.includes(HASH));
    assert.ok(!body.includes("?plain=1"));
  });

  it("lists a hashed judge entry in the judge cases issue without its text", () => {
    const corpusCase = hashedCase([HASHED_JUDGE, HASHED_FALSE_POSITIVE].join("\n"));
    assert.deepEqual(
      corpusCase.entries.map((entry) => entry.rule),
      ["undefined-acronym"],
    );
    const body = judgeBodyOf([corpusCase]);
    assert.ok(body.includes("- `q3` **false-positive**, line 22: (text not shown: the document may not be redistributed)"));
    assert.ok(!body.includes(OTHER_HASH));
  });

  it("opens an issue for the document instead of skipping its file as a problem", () => {
    const plan = planIssues([hashedCase(HASHED_FALSE_POSITIVE)], []);
    assert.deepEqual(plan.problems, []);
    assert.deepEqual(
      plan.actions.map((action) => action.kind),
      ["create"],
    );
  });
});

describe("titleOf and bodyOf", () => {
  it("names the document and its rules in the order they first appear", () => {
    assert.equal(titleOf(openCase([FALSE_POSITIVE, MISSED].join("\n"))), "chaff-corpus: q3 — undefined-acronym, numbering-gap");
  });

  it("cuts a very long title", () => {
    const many = Array.from(
      { length: 30 },
      (_, index) => `  - rule: rule-number-${String(index)}\n    line: ${String(index + 1)}\n    text: x\n    verdict: false-positive`,
    );
    const title = titleOf(openCase(many.join("\n")));
    assert.ok(title.length <= 200);
    assert.ok(title.endsWith("…"));
  });

  it("marks the body, links each entry to its line and keeps mentions and backticks inert", () => {
    const tricky = ["  - rule: r", "    line: 5", "    text: 'a `b` @someone'", "    verdict: false-positive", "    note: ask @owner"].join("\n");
    const body = bodyOf(openCase([tricky, MISSED].join("\n")));
    assert.equal(markedId(body), "q3");
    assert.ok(body.startsWith(markerOf("q3")));
    assert.ok(body.includes(`https://github.com/isamu/chaff-corpus/blob/main/${DOCUMENT}?plain=1#L5`));
    assert.ok(body.includes("``a `b` @\u200bsomeone``"));
    assert.ok(body.includes("ask @\u200bowner"));
    assert.ok(!/@someone|@owner/u.test(body));
    assert.ok(body.includes("**missed** `numbering-gap`"));
  });

  it("does not link lines into a document whose text is not committed", () => {
    const body = bodyOf({ ...openCase(FALSE_POSITIVE), documentPath: "docs/en/business/report/q3.yaml" });
    assert.ok(body.includes("line 18:"));
    assert.ok(!body.includes("#L18"));
  });

  it("reads no marker from an issue this sync did not write", () => {
    assert.equal(markedId("A person's issue about corpus-case q3"), undefined);
    assert.equal(markedId("text\n<!-- corpus-case: a-b -->\nmore"), "a-b");
  });
});

describe("planIssues", () => {
  const q3 = openCase([FALSE_POSITIVE, MISSED].join("\n"));

  it("opens an issue for a new case", () => {
    const plan = planIssues([q3], []);
    assert.deepEqual(plan.actions, [{ kind: "create", id: "q3", title: titleOf(q3), body: bodyOf(q3) }]);
    assert.deepEqual(plan.unchanged, []);
  });

  it("leaves an issue that already says what the corpus says", () => {
    const plan = planIssues([q3], [issueFor(q3)]);
    assert.deepEqual(plan.actions, []);
    assert.deepEqual(plan.unchanged, ["q3"]);
    const stored = planIssues([q3], [issueFor(q3, { body: `${bodyOf(q3).replaceAll("\n", "\r\n")}\r\n` })]);
    assert.deepEqual(stored.unchanged, ["q3"]);
  });

  it("updates the issue when the entries change", () => {
    const before = openCase(FALSE_POSITIVE);
    const plan = planIssues([q3], [issueFor(before)]);
    assert.deepEqual(plan.actions, [{ kind: "update", id: "q3", number: 7, title: titleOf(q3), body: bodyOf(q3), reopen: false }]);
  });

  it("updates the body when only a note changes and the title stays", () => {
    const before = openCase([FALSE_POSITIVE.replace("expanded in the footer", "old note"), MISSED].join("\n"));
    assert.equal(titleOf(before), titleOf(q3));
    const plan = planIssues([q3], [issueFor(before)]);
    assert.deepEqual(plan.actions, [{ kind: "update", id: "q3", number: 7, title: titleOf(q3), body: bodyOf(q3), reopen: false }]);
  });

  it("reopens a closed issue when its case has open entries again", () => {
    const plan = planIssues([q3], [issueFor(q3, { state: "CLOSED" })]);
    assert.equal(plan.actions.length, 1);
    assert.deepEqual(plan.actions[0], { kind: "update", id: "q3", number: 7, title: titleOf(q3), body: bodyOf(q3), reopen: true });
  });

  it("closes the issue when the document has no open entry left", () => {
    const plan = planIssues([openCase(CORRECT)], [issueFor(q3)]);
    assert.equal(plan.actions.length, 1);
    const [action] = plan.actions;
    assert.equal(action?.kind, "close");
    assert.ok(action?.kind === "close" && action.number === 7 && /resolved/u.test(action.comment));
  });

  it("closes the issue when the document is gone from the corpus", () => {
    const plan = planIssues([], [issueFor(q3)]);
    const [action] = plan.actions;
    assert.ok(action?.kind === "close" && /no longer in/u.test(action.comment));
  });

  it("leaves an already closed issue of a resolved case alone", () => {
    assert.deepEqual(planIssues([openCase(CORRECT)], [issueFor(q3, { state: "CLOSED" })]).actions, []);
  });

  it("keeps the issue of a malformed file as it is and reports the file", () => {
    const problem: CaseProblem = { id: "q3", problem: "findings is not a list" };
    const plan = planIssues([problem], [issueFor(q3)]);
    assert.deepEqual(plan.actions, []);
    assert.deepEqual(plan.problems, [problem]);
    assert.match(planSummary(plan), /skipped q3: findings is not a list/u);
  });

  it("ignores issues with the label but no marker", () => {
    const plan = planIssues([], [{ number: 3, title: "chaff-corpus: talk", body: "free text", state: "OPEN" }]);
    assert.deepEqual(plan.actions, []);
  });

  it("reopens the most recent of several closed issues", () => {
    const plan = planIssues([q3], [issueFor(q3, { number: 2, state: "CLOSED" }), issueFor(q3, { number: 9, state: "CLOSED" })]);
    assert.deepEqual(plan.actions, [{ kind: "update", id: "q3", number: 9, title: titleOf(q3), body: bodyOf(q3), reopen: true }]);
  });

  it("closes a second open issue with the same marker and keeps the older one", () => {
    const plan = planIssues([q3], [issueFor(q3, { number: 9 }), issueFor(q3, { number: 4 })]);
    assert.deepEqual(plan.unchanged, ["q3"]);
    assert.deepEqual(plan.actions, [{ kind: "close", id: "q3", number: 9, comment: "A duplicate of #4, which keeps this case." }]);
  });

  it("closes every open issue of a resolved case", () => {
    const plan = planIssues([openCase(CORRECT)], [issueFor(q3, { number: 9 }), issueFor(q3, { number: 4 })]);
    assert.deepEqual(
      plan.actions.map((action) => [action.kind, action.kind === "create" ? 0 : action.number]),
      [
        ["close", 4],
        ["close", 9],
      ],
    );
  });

  it("works on the open issue when a closed one has the same marker", () => {
    const plan = planIssues([q3], [issueFor(q3, { number: 2 }), issueFor(q3, { number: 9, state: "CLOSED" })]);
    assert.deepEqual(plan.actions, []);
    assert.deepEqual(plan.unchanged, ["q3"]);
  });

  it("orders the actions by document and counts them in the summary", () => {
    const other = { ...q3, id: "a-doc", expectedPath: "expected/a-doc.yaml" };
    const plan = planIssues([q3, other], [{ ...issueFor(q3), body: `${markerOf("gone")}\n` }]);
    assert.deepEqual(
      plan.actions.map((action) => [action.kind, action.id]),
      [
        ["create", "a-doc"],
        ["close", "gone"],
        ["create", "q3"],
      ],
    );
    assert.match(planSummary(plan), /^create 2, update 0, close 1, unchanged 0$/mu);
  });
});

describe("entries lint cannot act on", () => {
  const judgeCase = (id: string, findings: string): CorpusCase => {
    const result = openCaseOf(parse([`id: ${id}`, "findings:", findings].join("\n")), id, `docs/en/${id}.md`);
    if ("problem" in result) throw new Error(result.problem);
    return result;
  };
  const judgeIssue = (cases: readonly CorpusCase[], overrides: Partial<ExistingIssue> = {}): ExistingIssue => ({
    number: 30,
    title: JUDGE_CASES_TITLE,
    body: judgeBodyOf(cases),
    state: "OPEN",
    ...overrides,
  });
  const lintOnly = openCase([FALSE_POSITIVE, MISSED].join("\n"));

  it("separates the test:* entries from the ones lint can act on", () => {
    const result = openCase([JUDGE, FALSE_POSITIVE, JUDGE_MISSED].join("\n"));
    assert.deepEqual(
      result.entries.map((entry) => entry.rule),
      ["undefined-acronym"],
    );
    assert.deepEqual(result.judgeEntries, [
      { verdict: "false-positive", rule: "test:invented-detail", line: 22, text: "42 percent of readers" },
      { verdict: "missed", rule: "test:moral-ending", line: 50, text: "the closing lesson" },
    ]);
  });

  it("leaves out an entry that needs reading, and counts it", () => {
    const result = openCase([READING, FALSE_POSITIVE].join("\n"));
    assert.deepEqual(
      result.entries.map((entry) => entry.line),
      [18],
    );
    assert.deepEqual(result.judgeEntries, []);
    assert.equal(result.readingEntries, 1);
    assert.equal(openCase(FALSE_POSITIVE).readingEntries, 0);
  });

  it("accepts needs: reading on a correct entry and an empty needs, but nothing else", () => {
    assert.ok(!("problem" in caseOf(`${CORRECT}\n    needs: reading`)));
    assert.ok(!("problem" in caseOf(`${FALSE_POSITIVE}\n    needs:`)));
    ["judge", "Reading", "[reading]", "1", "true"].forEach((value) => {
      assert.match(problemOf(caseOf(`${FALSE_POSITIVE}\n    needs: ${value}`)), /needs that is not "reading"/u, value);
    });
  });

  it("keeps the issue of a document whose needs is malformed as it is", () => {
    const plan = planIssues([caseOf([FALSE_POSITIVE, `${MISSED}\n    needs: judge`].join("\n"))], [issueFor(lintOnly)]);
    assert.deepEqual(plan.actions, []);
    assert.equal(plan.problems.length, 1);
  });

  it("refuses a document whose id is the judge cases marker", () => {
    assert.match(problemOf(openCaseOf(parse(`id: ${JUDGE_CASES_ID}\nfindings: []`), JUDGE_CASES_ID, undefined)), /judge cases issue's marker/u);
  });

  it("lists only the lint entries in the issue of a document that has both", () => {
    const mixed = openCase([FALSE_POSITIVE, JUDGE, MISSED].join("\n"));
    assert.equal(titleOf(mixed), titleOf(lintOnly));
    assert.equal(bodyOf(mixed), bodyOf(lintOnly));
    assert.ok(!bodyOf(mixed).includes("test:"));
    const plan = planIssues([mixed], [issueFor(lintOnly)]);
    assert.deepEqual(
      plan.actions.map((action) => [action.kind, action.id]),
      [["create", JUDGE_CASES_ID]],
    );
    assert.deepEqual(plan.unchanged, ["q3"]);
  });

  it("closes the issue of a document whose only open entries are judge entries, saying where they went", () => {
    const judgeOnly = openCase([JUDGE, CORRECT].join("\n"));
    const plan = planIssues([judgeOnly], [issueFor(lintOnly)]);
    const close = plan.actions.find((action) => action.id === "q3");
    assert.ok(close?.kind === "close" && close.number === 7);
    assert.match(close.comment, /lint can act on/u);
    assert.ok(close.comment.includes(JUDGE_CASES_TITLE));
    assert.ok(!/resolved/u.test(close.comment));
  });

  it("opens no issue for a document whose only open entries need reading, and closes its issue saying so", () => {
    const readingOnly = openCase(READING);
    assert.deepEqual(planIssues([readingOnly], []).actions, []);
    const [close] = planIssues([readingOnly], [issueFor(lintOnly)]).actions;
    assert.ok(close?.kind === "close" && /needs: reading/u.test(close.comment));
    assert.ok(!close.comment.includes(JUDGE_CASES_TITLE));
  });

  it("lists no needs: reading entry in the judge cases issue", () => {
    const body = judgeBodyOf([openCase([READING, JUDGE].join("\n"))]);
    assert.ok(!body.includes("at the end of the day"));
    assert.ok(body.includes("42 percent of readers"));
  });

  it("creates the judge cases issue, grouped by rule with the document, the line link and the text", () => {
    const cases = [judgeCase("b-doc", [JUDGE_MISSED, JUDGE].join("\n")), judgeCase("a-doc", JUDGE)];
    const plan = planIssues(cases, []);
    assert.deepEqual(plan.actions, [{ kind: "create", id: JUDGE_CASES_ID, title: JUDGE_CASES_TITLE, body: judgeBodyOf(cases) }]);
    const body = judgeBodyOf(cases);
    assert.equal(markedId(body), JUDGE_CASES_ID);
    const order = [
      "### `test:invented-detail`",
      "`a-doc` **false-positive**",
      "`b-doc` **false-positive**",
      "### `test:moral-ending`",
      "`b-doc` **missed**",
    ].map((part) => body.indexOf(part));
    assert.ok(order.every((index) => index >= 0));
    assert.deepEqual(
      order,
      order.toSorted((left, right) => left - right),
    );
    assert.ok(body.includes("https://github.com/isamu/chaff-corpus/blob/main/docs/en/a-doc.md?plain=1#L22"));
    assert.ok(body.includes("`the closing lesson`"));
  });

  it("leaves the judge cases issue that is current, and updates or reopens one that is not", () => {
    const cases = [judgeCase("a-doc", JUDGE)];
    const current = planIssues(cases, [judgeIssue(cases)]);
    assert.deepEqual(current.actions, []);
    assert.deepEqual(current.unchanged, [JUDGE_CASES_ID]);
    const grown = [judgeCase("a-doc", [JUDGE, JUDGE_MISSED].join("\n"))];
    assert.deepEqual(planIssues(grown, [judgeIssue(cases)]).actions, [
      { kind: "update", id: JUDGE_CASES_ID, number: 30, title: JUDGE_CASES_TITLE, body: judgeBodyOf(grown), reopen: false },
    ]);
    const [reopened] = planIssues(cases, [judgeIssue(cases, { state: "CLOSED" })]).actions;
    assert.ok(reopened?.kind === "update" && reopened.reopen);
  });

  it("closes the judge cases issue when no judge entry is left, and leaves a closed one alone", () => {
    const before = [judgeCase("a-doc", JUDGE)];
    const plan = planIssues([judgeCase("a-doc", CORRECT)], [judgeIssue(before)]);
    assert.deepEqual(
      plan.actions.map((action) => [action.kind, action.id, action.kind === "close" ? action.number : 0]),
      [["close", JUDGE_CASES_ID, 30]],
    );
    assert.deepEqual(planIssues([judgeCase("a-doc", CORRECT)], [judgeIssue(before, { state: "CLOSED" })]).actions, []);
  });

  it("keeps the judge cases issue open while an expected file cannot be read", () => {
    const problem: CaseProblem = { id: "z-doc", problem: "findings is not a list" };
    assert.deepEqual(planIssues([judgeCase("a-doc", CORRECT), problem], [judgeIssue([judgeCase("a-doc", JUDGE)])]).actions, []);
  });

  it("never closes the judge cases issue as a document gone from the corpus", () => {
    const cases = [judgeCase("a-doc", JUDGE)];
    const plan = planIssues(cases, [judgeIssue(cases)]);
    assert.ok(plan.actions.every((action) => action.kind !== "close"));
  });

  it("closes a duplicate judge cases issue", () => {
    const cases = [judgeCase("a-doc", JUDGE)];
    const plan = planIssues(cases, [judgeIssue(cases, { number: 40 }), judgeIssue(cases)]);
    assert.deepEqual(plan.actions, [{ kind: "close", id: JUDGE_CASES_ID, number: 40, comment: "A duplicate of #30, which keeps this case." }]);
  });

  it("shortens the judge cases body to documents per rule, then to counts per rule, to stay under the limit", () => {
    const longText = "x".repeat(500);
    const entry = (line: number): string => `  - rule: test:invented-detail\n    line: ${String(line)}\n    text: ${longText}\n    verdict: false-positive`;
    const many = Array.from({ length: 200 }, (_, index) => judgeCase(`doc-${String(index)}`, entry(index + 1)));
    const shortened = judgeBodyOf(many);
    assert.ok(shortened.length <= ISSUE_BODY_LIMIT);
    assert.ok(!shortened.includes(longText));
    assert.ok(shortened.includes("- `doc-0`: 1 entry in [expected/doc-0.yaml]"));
    assert.match(shortened, /shortened/u);
    const longIds = Array.from({ length: 2000 }, (_, index) => judgeCase(`document-with-a-long-name-${String(index)}`, entry(index + 1)));
    const counts = judgeBodyOf(longIds);
    assert.ok(counts.length <= ISSUE_BODY_LIMIT);
    assert.ok(counts.includes("- `test:invented-detail`: 2000 entries in 2000 documents"));
    const few = judgeBodyOf([judgeCase("a-doc", entry(1))]);
    assert.ok(few.includes(longText));
    assert.ok(!/shortened/u.test(few));
  });
});
